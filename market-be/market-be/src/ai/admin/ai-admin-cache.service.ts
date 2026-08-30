/**
 * AI Admin Cache Service
 * In-memory TTL cache for AI responses.
 * Reduces NVIDIA NIM API calls and improves response time.
 */

import { Injectable } from '@nestjs/common';

interface CacheEntry {
  value: string;
  expiresAt: number;
}

@Injectable()
export class AIAdminCacheService {
  private readonly cache = new Map<string, CacheEntry>();
  private readonly DEFAULT_TTL_MS = 60 * 1000; // 1 minute (was 5 minutes)
  private readonly ADMIN_CHAT_TTL_MS = 30 * 1000; // 30 seconds for chat

  get(key: string): string | null {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }
    return entry.value;
  }

  set(key: string, value: string, ttlMs?: number): void {
    const expiresAt = Date.now() + (ttlMs ?? this.DEFAULT_TTL_MS);
    this.cache.set(key, { value, expiresAt });
  }

  /** Override TTL per-key (used for adminChat with shorter TTL) */
  setWithTTL(key: string, value: string, ttlMs: number): void {
    this.cache.set(key, { value, expiresAt: Date.now() + ttlMs });
  }

  delete(key: string): void {
    this.cache.delete(key);
  }

  clear(): void {
    this.cache.clear();
  }

  get size(): number {
    return this.cache.size;
  }

  /** Prune expired entries */
  prune(): number {
    const now = Date.now();
    let pruned = 0;
    for (const [key, entry] of this.cache.entries()) {
      if (now > entry.expiresAt) {
        this.cache.delete(key);
        pruned++;
      }
    }
    return pruned;
  }
}
