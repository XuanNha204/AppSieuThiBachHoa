/**
 * AI Utilities
 * Shared utility functions for the AI system.
 */

// ─── Language Utilities ────────────────────────────────────────────────────────

export class LanguageUtils {
  /**
   * Remove Vietnamese diacritics for text matching.
   */
  static removeDiacritics(str: string): string {
    if (!str) return '';
    return str
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D');
  }

  /**
   * Normalize text: lowercase, no diacritics, collapse spaces.
   */
  static normalize(str: string): string {
    if (!str) return '';
    let base = this.removeDiacritics(str.toLowerCase())
      .replace(/\s+/g, ' ')
      .trim();

    const brandMappings: Record<string, string> = {
      'strong bow': 'strongbow',
      'coca cola': 'cocacola',
      'coca-cola': 'cocacola',
      'tra xanh': 'traxanh',
      'trà xanh': 'traxanh',
      'mi hao hao': 'haohao',
      'hao hao': 'haohao',
    };

    for (const [brand, normalized] of Object.entries(brandMappings)) {
      base = base.replace(new RegExp(brand, 'gi'), normalized);
    }
    return base;
  }

  /**
   * Tokenize text into searchable tokens.
   */
  static tokenize(str: string, stopwords: Set<string>): string[] {
    return this.normalize(str)
      .split(/[^a-z0-9]+/g)
      .filter((t) => t.length >= 2 && !stopwords.has(t));
  }

  /**
   * Check if text contains Vietnamese characters.
   */
  static hasVietnamese(text: string): boolean {
    return /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(text);
  }

  /**
   * Calculate English reasoning score in text.
   */
  static englishReasoningScore(text: string): number {
    if (!text) return 0;
    const words = text.split(/\s+/).length || 1;
    const commonWords = (
      'the is are but wait let me first okay so need should because however check think response user asking want maybe since looking products customer available options cheapest recommend instructions suitable general question list mention says say price and that this for with which means from then just can about them their what have all one as if not only also here they would could will do we at in on to of a an'
    ).split(' ');
    const matches = (text.match(new RegExp(`\\b(${commonWords.join('|')})\\b`, 'gi')) || []).length;
    return matches / words;
  }

  /**
   * Check if text is mostly English (for leak detection).
   */
  static isMostlyEnglish(text: string): boolean {
    if (!text || text.length < 10) return false;
    if (this.hasVietnamese(text)) return false;
    return this.englishReasoningScore(text) > 0.25;
  }

  /**
   * Strip leading English paragraphs that precede Vietnamese content.
   */
  static stripLeadingEnglishParagraphs(text: string): string {
    if (!text) return '';
    const paragraphs = text.split(/\n{2,}/);
    const viParagraphs = paragraphs.filter((para) => {
      const t = para.trim();
      return t && (this.hasVietnamese(t) || t.length < 20);
    });
    if (viParagraphs.length > 0) {
      return viParagraphs.join('\n\n').trim();
    }
    const viLines = text.split('\n').filter((line) => {
      const t = line.trim();
      return t && this.hasVietnamese(t);
    });
    return viLines.join('\n').trim();
  }

  /**
   * Force extract Vietnamese content from mixed text.
   */
  static forceExtractVietnamese(text: string): string {
    if (!text) return '';
    if (this.hasVietnamese(text.slice(0, 60))) return text;

    const viMatch = text.match(/[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđĐ]/i);
    if (!viMatch || viMatch.index === undefined) return text;

    let startIdx = viMatch.index;
    while (startIdx > 0 && text[startIdx - 1] !== '\n' && text[startIdx - 1] !== '.') {
      startIdx--;
    }

    const extracted = text.slice(startIdx).trim();
    return extracted.length > 10 ? extracted : text;
  }

  /**
   * Clean reasoning text by removing English-only sentences.
   */
  static cleanReasoningText(text: string): string {
    if (!text) return '';
    const sentences = text.split(/(?<=[.!?])\s+/);
    const cleanSentences = sentences.filter((s) => {
      const t = s.trim();
      if (!t) return false;
      if (!this.hasVietnamese(t) && this.englishReasoningScore(t) > 0.3) {
        return false;
      }
      return true;
    });
    const result = cleanSentences.join(' ').trim();
    if (!this.hasVietnamese(result) && this.hasVietnamese(text)) {
      return this.stripLeadingEnglishParagraphs(text);
    }
    return result;
  }
}

// ─── Math Utilities ────────────────────────────────────────────────────────────

export class MathUtils {
  /**
   * Calculate cosine similarity between two vectors.
   */
  static cosine(a: number[], b: number[]): number {
    if (!a?.length || !b?.length || a.length !== b.length) return 0;
    let dot = 0, normA = 0, normB = 0;
    for (let i = 0; i < a.length; i++) {
      const x = a[i] ?? 0;
      const y = b[i] ?? 0;
      dot += x * y;
      normA += x * x;
      normB += y * y;
    }
    if (!normA || !normB) return 0;
    return dot / (Math.sqrt(normA) * Math.sqrt(normB));
  }

  /**
   * Calculate Levenshtein distance between two strings.
   */
  static levenshtein(a: string, b: string): number {
    const matrix = Array.from({ length: a.length + 1 }, () =>
      Array(b.length + 1).fill(0),
    );
    for (let i = 0; i <= a.length; i++) matrix[i][0] = i;
    for (let j = 0; j <= b.length; j++) matrix[0][j] = j;
    for (let i = 1; i <= a.length; i++) {
      for (let j = 1; j <= b.length; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        matrix[i][j] = Math.min(
          matrix[i - 1][j] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j - 1] + cost,
        );
      }
    }
    return matrix[a.length][b.length];
  }
}

// ─── Text Utilities ───────────────────────────────────────────────────────────

export class TextUtils {
  /**
   * Format currency in Vietnamese style.
   */
  static formatCurrency(amount: number): string {
    if (!Number.isFinite(amount)) return `${amount}đ`;
    return Math.round(amount).toLocaleString('vi-VN') + 'đ';
  }

  /**
   * Truncate text to max length with ellipsis.
   */
  static truncate(text: string, maxLength: number): string {
    if (!text || text.length <= maxLength) return text;
    return text.slice(0, maxLength - 3) + '...';
  }

  /**
   * Sanitize user input (remove dangerous characters).
   */
  static sanitizeInput(input: string, maxLength = 2000): string {
    return input
      .replace(/[<>]/g, '')
      .slice(0, maxLength)
      .trim();
  }
}
