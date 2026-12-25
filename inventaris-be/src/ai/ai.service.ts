import {
  BadGatewayException,
  HttpException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenAI, Type as GenAiType } from '@google/genai';
import { PrismaService } from '../prisma/prisma.service.js';
import { ChatDto } from './dto/chat.dto.js';
import { GenerateDescriptionDto } from './dto/generate-description.dto.js';

const DEFAULT_MODEL = 'gemini-2.5-flash';

export interface InventoryStats {
  totalCategories: number;
  totalProducts: number;
  totalStockUnits: number;
  totalInventoryValue: number;
  lowStockCount: number;
  outOfStockCount: number;
}

export interface RestockRecommendation {
  productName: string;
  sku: string;
  currentStock: number;
  minStock: number;
  suggestedRestock: number;
  reason: string;
}

export interface InventoryInsightResponse {
  model: string;
  generatedAt: string;
  stats: InventoryStats;
  summary: string;
  healthStatus: 'sehat' | 'perhatian' | 'kritis';
  highlights: string[];
  restockRecommendations: RestockRecommendation[];
}

interface RawInsightPayload {
  summary?: string;
  healthStatus?: 'sehat' | 'perhatian' | 'kritis';
  highlights?: string[];
  restockRecommendations?: RestockRecommendation[];
}

const rupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

@Injectable()
export class AiService {
  private client: GoogleGenAI | null = null;

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  private getApiKey(): string {
    return (this.config.get<string>('GEMINI_API_KEY') ?? '').trim();
  }

  private getModel(): string {
    const configured = (this.config.get<string>('GEMINI_MODEL') ?? '').trim();
    return configured || DEFAULT_MODEL;
  }

  private getClient(): GoogleGenAI {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      throw new ServiceUnavailableException(
        'GEMINI_API_KEY belum diatur di file .env backend. Tambahkan API key Gemini terlebih dahulu.',
      );
    }
    if (!this.client) {
      this.client = apiKey.startsWith('AQ.')
        ? new GoogleGenAI({ vertexai: true, apiKey })
        : new GoogleGenAI({ apiKey });
    }
    return this.client;
  }

  getStatus() {
    return {
      configured: this.getApiKey().length > 0,
      model: this.getModel(),
    };
  }

  private async getInventorySnapshot() {
    const [categories, products] = await Promise.all([
      this.prisma.category.findMany({
        include: { _count: { select: { products: true } } },
        orderBy: { name: 'asc' },
      }),
      this.prisma.product.findMany({
        include: { category: { select: { name: true } } },
        orderBy: { createdAt: 'desc' },
        take: 200,
      }),
    ]);

    const totalStockUnits = products.reduce((sum, p) => sum + p.stock, 0);
    const totalInventoryValue = products.reduce(
      (sum, p) => sum + p.price * p.stock,
      0,
    );
    const lowStockProducts = products.filter((p) => p.stock <= p.minStock);
    const outOfStockCount = products.filter((p) => p.stock === 0).length;

    const stats: InventoryStats = {
      totalCategories: categories.length,
      totalProducts: products.length,
      totalStockUnits,
      totalInventoryValue,
      lowStockCount: lowStockProducts.length,
      outOfStockCount,
    };

    const categoryLines =
      categories.length > 0
        ? categories
            .map((c) => `- ${c.name}: ${c._count.products} produk`)
            .join('\n')
        : '- (Belum ada kategori)';

    const productLines =
      products.length > 0
        ? products
            .map((p) => {
              const status =
                p.stock === 0
                  ? 'HABIS'
                  : p.stock <= p.minStock
                    ? 'MENIPIS'
                    : 'AMAN';
              return `- ${p.name} | SKU: ${p.sku} | Kategori: ${p.category.name} | Harga: ${rupiah.format(p.price)} | Stok: ${p.stock} (min: ${p.minStock}) [${status}]`;
            })
            .join('\n')
        : '- (Belum ada produk)';

    const contextText = [
      '=== RINGKASAN INVENTARIS SAAT INI ===',
      `Total Kategori: ${stats.totalCategories}`,
      `Total Produk (maks 200 terbaru): ${stats.totalProducts}`,
      `Total Unit Stok: ${stats.totalStockUnits}`,
      `Total Nilai Inventaris: ${rupiah.format(stats.totalInventoryValue)}`,
      `Produk Stok Menipis: ${stats.lowStockCount} (Habis: ${stats.outOfStockCount})`,
      '',
      '=== DAFTAR KATEGORI ===',
      categoryLines,
      '',
      '=== DAFTAR PRODUK ===',
      productLines,
    ].join('\n');

    return { stats, lowStockProducts, contextText };
  }

  private handleAiError(err: unknown): never {
    if (err instanceof HttpException) {
      throw err;
    }
    const rawMessage = err instanceof Error ? err.message : String(err);
    const lower = rawMessage.toLowerCase();

    if (lower.includes('api key') || lower.includes('api_key_invalid')) {
      throw new ServiceUnavailableException(
        'API key Gemini tidak valid. Periksa kembali GEMINI_API_KEY di file .env backend.',
      );
    }
    if (
      lower.includes('quota') ||
      lower.includes('resource_exhausted') ||
      lower.includes('429')
    ) {
      throw new ServiceUnavailableException(
        'Kuota Gemini API sedang tercapai. Coba lagi beberapa saat lagi.',
      );
    }

    throw new BadGatewayException(
      `Gagal menghubungi Gemini AI: ${rawMessage}`,
    );
  }

  async chat(dto: ChatDto) {
    const client = this.getClient();
    const model = this.getModel();
    const { contextText } = await this.getInventorySnapshot();

    const systemInstruction = [
      'Kamu adalah Asisten AI untuk aplikasi "Inventaris Toko".',
      'Jawab selalu dalam Bahasa Indonesia yang ringkas, jelas, ramah, dan praktis.',
      'Gunakan HANYA data inventaris aktual di bawah ini sebagai referensi fakta. Jika data tidak tersedia, katakan dengan jujur tanpa mengarang.',
      'Format harga menggunakan Rupiah (Rp).',
      '',
      contextText,
    ].join('\n');

    const contents = [
      ...(dto.history ?? []).map((item) => ({
        role: item.role,
        parts: [{ text: item.text }],
      })),
      {
        role: 'user' as const,
        parts: [{ text: dto.message }],
      },
    ];

    try {
      const response = await client.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction,
          temperature: 0.4,
        },
      });

      const reply = (response.text ?? '').trim();
      if (!reply) {
        throw new BadGatewayException('Gemini tidak mengembalikan jawaban.');
      }

      return { reply, model };
    } catch (err) {
      this.handleAiError(err);
    }
  }

  async generateDescription(dto: GenerateDescriptionDto) {
    const client = this.getClient();
    const model = this.getModel();

    const promptLines = [
      'Buatkan deskripsi produk yang singkat, informatif, dan menarik dalam Bahasa Indonesia untuk katalog inventaris toko.',
      'Aturan: maksimal 2-3 kalimat, tanpa tanda kutip pembuka/penutup, tanpa format markdown atau bullet list, langsung teks deskripsinya saja.',
      '',
      `Nama produk: ${dto.name}`,
    ];

    if (dto.sku) promptLines.push(`SKU: ${dto.sku}`);
    if (dto.categoryName) promptLines.push(`Kategori: ${dto.categoryName}`);
    if (typeof dto.price === 'number' && dto.price > 0) {
      promptLines.push(`Harga: ${rupiah.format(dto.price)}`);
    }
    if (dto.existingDescription?.trim()) {
      promptLines.push(
        `Catatan/deskripsi awal untuk disempurnakan: ${dto.existingDescription.trim()}`,
      );
    }

    try {
      const response = await client.models.generateContent({
        model,
        contents: promptLines.join('\n'),
        config: {
          temperature: 0.6,
        },
      });

      const description = (response.text ?? '').trim();
      if (!description) {
        throw new BadGatewayException(
          'Gemini tidak mengembalikan deskripsi produk.',
        );
      }

      return { description, model };
    } catch (err) {
      this.handleAiError(err);
    }
  }

  async analyzeInventory(): Promise<InventoryInsightResponse> {
    const client = this.getClient();
    const model = this.getModel();
    const { stats, contextText } = await this.getInventorySnapshot();
    const generatedAt = new Date().toISOString();

    if (stats.totalProducts === 0) {
      return {
        model,
        generatedAt,
        stats,
        summary:
          'Belum ada data produk di inventaris. Tambahkan kategori dan produk terlebih dahulu agar Gemini dapat menganalisis kesehatan stok dan memberi rekomendasi restock.',
        healthStatus: 'sehat',
        highlights: [
          `Terdapat ${stats.totalCategories} kategori yang sudah dibuat.`,
          'Belum ada produk yang tercatat di basis data.',
        ],
        restockRecommendations: [],
      };
    }

    const prompt = [
      'Analisis kondisi inventaris toko berikut dalam Bahasa Indonesia.',
      'Berikan ringkasan eksekutif singkat (2-3 kalimat), status kesehatan stok ("sehat", "perhatian", atau "kritis"), 3-4 sorotan penting, dan daftar rekomendasi restock untuk produk yang stoknya habis atau menipis (maksimal 8 produk prioritas tertinggi).',
      'Jika semua stok aman, kembalikan restockRecommendations sebagai array kosong.',
      '',
      contextText,
    ].join('\n');

    try {
      const response = await client.models.generateContent({
        model,
        contents: prompt,
        config: {
          temperature: 0.2,
          responseMimeType: 'application/json',
          responseSchema: {
            type: GenAiType.OBJECT,
            properties: {
              summary: { type: GenAiType.STRING },
              healthStatus: {
                type: GenAiType.STRING,
                enum: ['sehat', 'perhatian', 'kritis'],
              },
              highlights: {
                type: GenAiType.ARRAY,
                items: { type: GenAiType.STRING },
              },
              restockRecommendations: {
                type: GenAiType.ARRAY,
                items: {
                  type: GenAiType.OBJECT,
                  properties: {
                    productName: { type: GenAiType.STRING },
                    sku: { type: GenAiType.STRING },
                    currentStock: { type: GenAiType.INTEGER },
                    minStock: { type: GenAiType.INTEGER },
                    suggestedRestock: { type: GenAiType.INTEGER },
                    reason: { type: GenAiType.STRING },
                  },
                  required: [
                    'productName',
                    'sku',
                    'currentStock',
                    'minStock',
                    'suggestedRestock',
                    'reason',
                  ],
                },
              },
            },
            required: [
              'summary',
              'healthStatus',
              'highlights',
              'restockRecommendations',
            ],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      const parsed = this.parseInsightJson(rawText, stats);

      return {
        model,
        generatedAt,
        stats,
        ...parsed,
      };
    } catch (err) {
      this.handleAiError(err);
    }
  }

  private parseInsightJson(
    rawText: string,
    stats: InventoryStats,
  ): Omit<InventoryInsightResponse, 'model' | 'generatedAt' | 'stats'> {
    const defaultStatus: 'sehat' | 'perhatian' | 'kritis' =
      stats.outOfStockCount > 0
        ? 'kritis'
        : stats.lowStockCount > 0
          ? 'perhatian'
          : 'sehat';

    try {
      const cleaned = rawText
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      const data = JSON.parse(cleaned) as RawInsightPayload;
      const validStatus =
        data.healthStatus === 'sehat' ||
        data.healthStatus === 'perhatian' ||
        data.healthStatus === 'kritis'
          ? data.healthStatus
          : defaultStatus;

      return {
        summary:
          typeof data.summary === 'string' && data.summary.trim()
            ? data.summary.trim()
            : 'Analisis inventaris selesai dibuat.',
        healthStatus: validStatus,
        highlights: Array.isArray(data.highlights)
          ? data.highlights.filter(
              (item): item is string =>
                typeof item === 'string' && item.trim().length > 0,
            )
          : [],
        restockRecommendations: Array.isArray(data.restockRecommendations)
          ? data.restockRecommendations
          : [],
      };
    } catch {
      return {
        summary: rawText || 'Analisis inventaris selesai dibuat.',
        healthStatus: defaultStatus,
        highlights: [],
        restockRecommendations: [],
      };
    }
  }
}
