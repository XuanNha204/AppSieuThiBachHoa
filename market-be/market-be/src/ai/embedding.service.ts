/**
 * Embedding Service
 * Generates deterministic local embeddings for product similarity search.
 * Hosted fallback models are used for chat only, so embeddings remain local
 * and require no second hosted model or API key.
 */

import { Injectable, Logger } from '@nestjs/common';

const EMBEDDING_DIMENSIONS = 768;

@Injectable()
export class EmbeddingService {
  private readonly logger = new Logger(EmbeddingService.name);

  constructor() {
    this.logger.log('EmbeddingService initialized with local feature hashing');
  }

  /**
   * Generate a normalized vector from Vietnamese-friendly word and character
   * features. Identical and near-identical product terms share dimensions.
   */
  async generateEmbedding(text: string): Promise<number[]> {
    const normalized = this.normalize(text);
    const vector = new Array<number>(EMBEDDING_DIMENSIONS).fill(0);

    if (!normalized) {
      return vector;
    }

    const words = normalized.split(/\s+/).filter(Boolean);
    const features = [...words];
    for (const word of words) {
      const padded = `^${word}$`;
      for (let i = 0; i <= padded.length - 3; i++) {
        features.push(padded.slice(i, i + 3));
      }
    }

    for (const feature of features) {
      const hash = this.hash(feature);
      const index = hash % EMBEDDING_DIMENSIONS;
      const sign = (hash & 1) === 0 ? 1 : -1;
      vector[index] += sign;
    }

    const magnitude = Math.sqrt(
      vector.reduce((sum, value) => sum + value * value, 0),
    );
    return magnitude > 0 ? vector.map((value) => value / magnitude) : vector;
  }

  private normalize(text: string): string {
    return (text || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  private hash(value: string): number {
    let hash = 2166136261;
    for (let i = 0; i < value.length; i++) {
      hash ^= value.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }
}
