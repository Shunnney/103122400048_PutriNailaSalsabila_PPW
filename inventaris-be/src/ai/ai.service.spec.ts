import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import type { Mock } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { AiService } from './ai.service.js';

const generateContentMock = vi.fn();

vi.mock('@google/genai', () => ({
  Type: {
    OBJECT: 'OBJECT',
    STRING: 'STRING',
    ARRAY: 'ARRAY',
    INTEGER: 'INTEGER',
  },
  GoogleGenAI: class {
    models = {
      generateContent: generateContentMock,
    };
  },
}));

describe('AiService', () => {
  let service: AiService;
  let configValues: Record<string, string | undefined>;
  let prisma: {
    category: { findMany: Mock };
    product: { findMany: Mock };
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    configValues = {
      GEMINI_API_KEY: 'test-gemini-key',
      GEMINI_MODEL: 'gemini-2.5-flash',
    };
    prisma = {
      category: { findMany: vi.fn() },
      product: { findMany: vi.fn() },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AiService,
        {
          provide: ConfigService,
          useValue: {
            get: vi.fn((key: string) => configValues[key]),
          },
        },
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<AiService>(AiService);
  });

  it('getStatus mengembalikan configured true saat GEMINI_API_KEY tersedia', () => {
    expect(service.getStatus()).toEqual({
      configured: true,
      model: 'gemini-2.5-flash',
    });
  });

  it('getStatus mengembalikan configured false saat GEMINI_API_KEY kosong', () => {
    configValues.GEMINI_API_KEY = '';
    expect(service.getStatus()).toEqual({
      configured: false,
      model: 'gemini-2.5-flash',
    });
  });

  it('melempar ServiceUnavailableException saat GEMINI_API_KEY belum diatur', async () => {
    configValues.GEMINI_API_KEY = '';

    await expect(
      service.generateDescription({ name: 'Kopi Tubruk' }),
    ).rejects.toThrow(ServiceUnavailableException);
  });

  it('generateDescription mengembalikan deskripsi dari Gemini', async () => {
    generateContentMock.mockResolvedValue({
      text: 'Kopi arabika sangrai medium dengan aroma floral yang lembut.',
    });

    const result = await service.generateDescription({
      name: 'Kopi Arabika 250g',
      sku: 'KOP-01',
      categoryName: 'Minuman',
      price: 65000,
    });

    expect(result).toEqual({
      description: 'Kopi arabika sangrai medium dengan aroma floral yang lembut.',
      model: 'gemini-2.5-flash',
    });
    expect(generateContentMock).toHaveBeenCalledTimes(1);
  });

  it('chat menyertakan snapshot inventaris dari Prisma dan mengembalikan balasan Gemini', async () => {
    prisma.category.findMany.mockResolvedValue([
      { id: 'c1', name: 'Minuman', _count: { products: 1 } },
    ]);
    prisma.product.findMany.mockResolvedValue([
      {
        id: 'p1',
        name: 'Teh Hijau',
        sku: 'TEH-01',
        price: 15000,
        stock: 2,
        minStock: 5,
        category: { name: 'Minuman' },
      },
    ]);
    generateContentMock.mockResolvedValue({
      text: 'Saat ini produk Teh Hijau (TEH-01) stoknya menipis (tersisa 2 dari batas minimal 5).',
    });

    const result = await service.chat({
      message: 'Produk mana yang stoknya menipis?',
    });

    expect(result.reply).toContain('Teh Hijau');
    expect(result.model).toBe('gemini-2.5-flash');
    expect(prisma.category.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.product.findMany).toHaveBeenCalledTimes(1);
  });

  it('analyzeInventory mengembalikan ringkasan langsung tanpa memanggil Gemini jika belum ada produk', async () => {
    prisma.category.findMany.mockResolvedValue([]);
    prisma.product.findMany.mockResolvedValue([]);

    const result = await service.analyzeInventory();

    expect(result.stats.totalProducts).toBe(0);
    expect(result.healthStatus).toBe('sehat');
    expect(result.restockRecommendations).toEqual([]);
    expect(generateContentMock).not.toHaveBeenCalled();
  });

  it('analyzeInventory mem-parsing JSON terstruktur dari Gemini beserta statistik akurat', async () => {
    prisma.category.findMany.mockResolvedValue([
      { id: 'c1', name: 'Minuman', _count: { products: 1 } },
    ]);
    prisma.product.findMany.mockResolvedValue([
      {
        id: 'p1',
        name: 'Teh Hijau',
        sku: 'TEH-01',
        price: 10000,
        stock: 0,
        minStock: 5,
        category: { name: 'Minuman' },
      },
    ]);
    generateContentMock.mockResolvedValue({
      text: JSON.stringify({
        summary: 'Ada 1 produk yang stoknya habis dan perlu segera direstock.',
        healthStatus: 'kritis',
        highlights: ['Teh Hijau kehabisan stok.'],
        restockRecommendations: [
          {
            productName: 'Teh Hijau',
            sku: 'TEH-01',
            currentStock: 0,
            minStock: 5,
            suggestedRestock: 15,
            reason: 'Stok habis (0 dari minimal 5).',
          },
        ],
      }),
    });

    const result = await service.analyzeInventory();

    expect(result.healthStatus).toBe('kritis');
    expect(result.stats.outOfStockCount).toBe(1);
    expect(result.stats.lowStockCount).toBe(1);
    expect(result.restockRecommendations).toHaveLength(1);
    expect(result.restockRecommendations[0].sku).toBe('TEH-01');
  });
});
