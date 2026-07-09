/**
 * Embedding Service
 * Generates text embeddings using LM Studio's OpenAI-compatible embeddings endpoint.
 */

import { Injectable, Logger } from '@nestjs/common';
import { LMStudioProvider } from './providers/lmstudio.provider';

@Injectable()
export class EmbeddingService {
  private readonly logger = new Logger(EmbeddingService.name);

  constructor(private readonly lmProvider: LMStudioProvider) {
    this.logger.log('EmbeddingService initialized with LM Studio provider');
  }

  /**
   * Generate embedding vector for text using LM Studio.
   * Returns zero vector on failure so products can still be created.
   */
  async generateEmbedding(text: string): Promise<number[]> {
    return this.lmProvider.embed(text);
  }
}
