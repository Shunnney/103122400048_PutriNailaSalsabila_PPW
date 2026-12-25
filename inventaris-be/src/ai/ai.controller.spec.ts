import { Reflector } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import type { Mock } from 'vitest';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { AiController } from './ai.controller.js';
import { AiService } from './ai.service.js';

describe('AiController', () => {
  let controller: AiController;
  let service: {
    getStatus: Mock;
    chat: Mock;
    generateDescription: Mock;
    analyzeInventory: Mock;
  };

  beforeEach(async () => {
    service = {
      getStatus: vi.fn(),
      chat: vi.fn(),
      generateDescription: vi.fn(),
      analyzeInventory: vi.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AiController],
      providers: [{ provide: AiService, useValue: service }],
    }).compile();

    controller = module.get<AiController>(AiController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('getStatus meneruskan ke service', () => {
    service.getStatus.mockReturnValue({
      configured: true,
      model: 'gemini-2.5-flash',
    });

    expect(controller.getStatus()).toEqual({
      configured: true,
      model: 'gemini-2.5-flash',
    });
    expect(service.getStatus).toHaveBeenCalledTimes(1);
  });

  it('chat meneruskan dto ke service', async () => {
    service.chat.mockResolvedValue({
      reply: 'Stok aman.',
      model: 'gemini-2.5-flash',
    });

    const dto = { message: 'Bagaimana kondisi stok?' };
    await expect(controller.chat(dto)).resolves.toEqual({
      reply: 'Stok aman.',
      model: 'gemini-2.5-flash',
    });
    expect(service.chat).toHaveBeenCalledWith(dto);
  });

  it('generateDescription meneruskan dto ke service', async () => {
    service.generateDescription.mockResolvedValue({
      description: 'Kopi arabika pilihan.',
      model: 'gemini-2.5-flash',
    });

    const dto = { name: 'Kopi Arabika' };
    await expect(controller.generateDescription(dto)).resolves.toEqual({
      description: 'Kopi arabika pilihan.',
      model: 'gemini-2.5-flash',
    });
    expect(service.generateDescription).toHaveBeenCalledWith(dto);
  });

  it('analyzeInventory meneruskan ke service', async () => {
    service.analyzeInventory.mockResolvedValue({ summary: 'Ringkasan' });

    await expect(controller.analyzeInventory()).resolves.toEqual({
      summary: 'Ringkasan',
    });
    expect(service.analyzeInventory).toHaveBeenCalledTimes(1);
  });

  it('dilindungi JwtAuthGuard di tingkat kelas', () => {
    const guards = new Reflector().get<unknown[]>('__guards__', AiController);

    expect(guards).toEqual([JwtAuthGuard]);
  });
});
