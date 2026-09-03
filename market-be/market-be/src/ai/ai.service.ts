/**
 * AI Service — Customer-Facing Chat
 *
 * Uses ordered NVIDIA NIM and optional OpenRouter model pools.
 */

import { Injectable, Logger } from '@nestjs/common';
import { AIGatewayProvider } from './providers/ai-gateway.provider';
import { EmbeddingService } from './embedding.service';
import { ProductService } from 'src/admin/product/product.service';
import { LanguageUtils, MathUtils } from './utils/ai.utils';
import { ShoppingAgentService } from './shopping-agent.service';
import type {
  ChatResult,
  IntentType,
  CategoryMatch,
  SanitizedProduct,
  AIChatMessage,
} from './types/ai.types';

type CustomerLanguage = 'vi' | 'en';

// ─── Constants ─────────────────────────────────────────────────────────────────

const STOPWORDS = new Set([
  'khong',
  'ko',
  'k',
  'co',
  'nhung',
  'loai',
  'gi',
  'nao',
  'nhe',
  'anh',
  'chi',
  'ban',
  'em',
  'thi',
  'gia',
  'bao',
  'nhieu',
  'theo',
  'the',
  'san',
  'pham',
  'mua',
  'can',
  'cho',
  'o',
  'voi',
  'va',
  'neu',
  'giup',
  'hoi',
  'cua',
  'nha',
  'minh',
  'la',
  'duoc',
  'muon',
  'tim',
  'xin',
  'chao',
  'oi',
  'day',
  'nay',
  'cac',
  'mot',
]);

const LEAK_SIGNALS = [
  'luu y quan trong',
  'chi duoc nhac',
  'danh sach tren',
  'nhan vien trai van',
  'ban la nhan vien',
  'nguyen tac bat buoc',
  'huong dan khach',
  'critical rule',
  'output in vietnamese',
  'never write english',
  'bat dau bang da',
  'tuyet doi khong viet tieng anh',
];

// ─── Service ───────────────────────────────────────────────────────────────────

@Injectable()
export class AIService {
  private readonly logger = new Logger(AIService.name);
  private readonly MIN_SIMILARITY = 0.4;
  private readonly LOW_STOCK_THRESHOLD = 5;
  private readonly CHEAP_PRICE_THRESHOLD = 50000;

  public readonly quickSuggestions: string[] = [
    'Tôi có 400k, hãy chọn nguyên liệu cho bữa tối và thêm vào giỏ',
    'Hôm nay ăn gì?',
    'Thịt có những loại nào?',
    'Gợi ý bữa tối cho 3 người',
    'Có rau củ gì tươi không?',
    'Món ăn sáng nhanh?',
    'Tôi muốn nấu lẩu',
    'Đồ uống giải khát?',
    'Gợi ý combo cho party',
  ];

  private readonly CATEGORY_CONFIG: Array<{
    dbName: string;
    label: string;
    synonyms: string[];
  }> = [
    {
      dbName: 'vegetable',
      label: 'Rau, hoa, quả',
      synonyms: [
        'rau',
        'rau cu',
        'rau xanh',
        'rau cu qua',
        'trai cay',
        'hoa qua',
        'qua',
        'cu',
        'bong cai',
        'ca rot',
        'ca chua',
        'dua leo',
        'bap',
        'rau muong',
        'cai',
        'bap cai',
        'nam',
        'nam rong',
        'rau song',
      ],
    },
    {
      dbName: 'meat',
      label: 'Thịt',
      synonyms: [
        'thit',
        'thit cac loai',
        'thit bo',
        'thit heo',
        'thit ga',
        'thit lon',
        'suon',
        'xuong',
        'ba chi',
        'gio',
        'cha',
        'nem',
        'thit kho',
        'thit xong khoi',
        'cha bong',
        'cha lua',
      ],
    },
    {
      dbName: 'seafood',
      label: 'Hải sản',
      synonyms: [
        'hai san',
        'do bien',
        'tom',
        'ca',
        'muc',
        'cua',
        'bach tuoc',
        'ngheu',
        'so',
        'ca bien',
        'tom khong',
        'ca kho',
        'ca map',
        'so huu',
        'ca loc',
        'ca basa',
        'ca nguc',
        'tom su',
      ],
    },
    {
      dbName: 'dry-food',
      label: 'Đồ khô',
      synonyms: [
        'do kho',
        'thuc pham kho',
        'tom kho',
        'ca kho',
        'nam kho',
        'moc nhi',
        'muc kho',
        'tom rim',
        'ca ri',
        'muc xao',
      ],
    },
    {
      dbName: 'spice',
      label: 'Gia vị',
      synonyms: [
        'gia vi',
        'nuoc mam',
        'muoi',
        'duong',
        'bot nem',
        'hat nem',
        'tuong',
        'nuoc tuong',
        'dau an',
        'giam',
        'ot',
        'tieu',
        'toi',
        'hanh',
        'sa te',
        'bot canh',
        'bot chua',
        'ot tet',
        'tuong ot',
        'cay',
        'man',
        'chua',
        'ngot',
      ],
    },
    {
      dbName: 'beverage',
      label: 'Đồ uống',
      synonyms: [
        'do uong',
        'nuoc giai khat',
        'nuoc ngot',
        'nuoc uong',
        'bia',
        'tra',
        'cafe',
        'nuoc ep',
        'sinh to',
        'nuoc suoi',
        'nuoc khoang',
        'ruou',
        'nuoc trai cay',
        'tra sua',
        'ca phe',
        'sua chua uong',
      ],
    },
    {
      dbName: 'snack',
      label: 'Bánh kẹo & Snack',
      synonyms: [
        'banh keo',
        'snack',
        'bim bim',
        'keo',
        'banh',
        'socola',
        'chocolate',
        'banh quy',
        'banh gao',
        'khoai tay chien',
        'banh dau',
        'banh troi',
        'banh da',
        'banh chuoi',
        'banh plan',
        'banh xep',
      ],
    },
    {
      dbName: 'frozen-food',
      label: 'Đồ đông lạnh',
      synonyms: [
        'dong lanh',
        'do dong lanh',
        'kem',
        'vien chien',
        'nuget',
        'xuc xich dong lanh',
        'banh da lon',
        'pizza dong lanh',
        'banh my dong',
        'com dong',
        'thit dong',
      ],
    },
    {
      dbName: 'instant-food',
      label: 'Thực phẩm ăn liền',
      synonyms: [
        'thuc pham an lien',
        'mi an lien',
        'mi goi',
        'an lien',
        'mi',
        'bun an lien',
        'chao an lien',
        'pho an lien',
        'hao hao',
        'omachi',
        'kokomi',
        'wai wai',
        'gaufre',
        'milo',
        'porridge',
        'chao',
        'bun',
        'pho',
        'hu tieu',
        'cao tuong',
        'ot chao',
      ],
    },
    {
      dbName: 'dairy',
      label: 'Sữa & sản phẩm từ sữa',
      synonyms: [
        'sua',
        'pho mai',
        'yogurt',
        'sua tuoi',
        'sua bot',
        'sua chua',
        'kem tuoi',
        'sua dac',
        'sua chua an',
        'vien sua',
        'sua de',
      ],
    },
    {
      dbName: 'grain',
      label: 'Gạo, ngũ cốc, mì',
      synonyms: [
        'gao',
        'ngu coc',
        'gao st25',
        'yen mach',
        'nep',
        'bot',
        'bun kho',
        'pho kho',
        'nui kho',
        'mi',
        'mi tom',
        'mi trung',
        'banh pho',
        'bot nem chua',
        'gao nep',
        'ngu coc an',
      ],
    },
    {
      dbName: 'houseware',
      label: 'Đồ gia dụng',
      synonyms: [
        'do gia dung',
        'noi',
        'chao',
        'bep',
        'chen',
        'dua',
        'muong',
        'nia',
        'dao',
        'thot nhua',
        'noi com',
        'am sac',
        'lo nuong',
        'dau xanh',
        'chao dap',
        'luoi chao',
        'vo',
      ],
    },
    {
      dbName: 'personal-care',
      label: 'Chăm sóc cá nhân',
      synonyms: [
        'cham soc ca nhan',
        'my pham',
        'dau goi',
        'sua tam',
        'kem danh rang',
        'ban chai',
        'sua rua mat',
        'kem duong da',
        'nuoc hoa',
        'duong trang',
        'son mu',
        'dau xa',
        'lot khau tru',
      ],
    },
    {
      dbName: 'cleaning',
      label: 'Vệ sinh nhà cửa',
      synonyms: [
        've sinh nha cua',
        'nuoc lau nha',
        'nuoc rua chen',
        'chat tay',
        'giat',
        'bot giat',
        'nuoc tra san',
        'rua san',
        'tam cau',
        'giay ve sinh',
        'khau trang',
        'bang ve sinh',
      ],
    },
    {
      dbName: 'pet',
      label: 'Đồ cho thú cưng',
      synonyms: [
        'thu cung',
        'do cho cho',
        'do cho meo',
        'thuc an cho',
        'thuc an meo',
        'suon cho',
        'xa hong',
        'sua tam cho',
        'chuong cho',
        'thung cat',
        'caung',
      ],
    },
  ];

  private readonly INTENT_PATTERNS: Array<{
    intent: IntentType;
    patterns: RegExp[];
  }> = [
    {
      intent: 'greeting',
      patterns: [
        /^(xin chao|hello|hi|hey|good morning|good afternoon|chao|alo|oi|cho hoi)/,
        /^(ban oi|cho oi|anh oi|chi oi)/,
      ],
    },
    {
      intent: 'price_inquiry',
      patterns: [
        /gia bao nhieu/,
        /bao nhieu tien/,
        /gia ca/,
        /co re khong/,
        /giam gia/,
        /khuyen mai/,
        /sale/,
        /gia tot/,
        /how much/,
        /price/,
      ],
    },
    {
      intent: 'stock_inquiry',
      patterns: [
        /con hang khong/,
        /con khong/,
        /het chua/,
        /con san khong/,
        /co san khong/,
        /con nhieu khong/,
        /in stock/,
        /available/,
        /sold out/,
      ],
    },
    {
      intent: 'compare',
      patterns: [
        /loai nao ngon/,
        /loai nao tot/,
        /nen mua gi/,
        /khac gi nhau/,
        /so sanh/,
        /tot hon/,
        /ngon hon/,
        /compare/,
        /which.*better/,
        /which.*best/,
      ],
    },
    {
      intent: 'meal_suggestion',
      patterns: [
        /goi y bua/,
        /nau gi/,
        /an gi ngon/,
        /an gi hom nay/,
        /bua toi/,
        /bua trua/,
        /bua sang/,
        /thuc don/,
        /mon an/,
        /(\d+)\s*nguoi/,
        /an sang/,
        /sang nhanh/,
        /lau/,
        /combo\s+(party|sinh nhat|noi|day)/,
        /party/,
        /meal/,
        /dinner/,
        /lunch/,
        /breakfast/,
        /(\d+)\s*(people|persons?)/,
      ],
    },
    {
      intent: 'meal_suggestion',
      patterns: [/an bat/, /an lien/, /nhanh/, /combo/],
    },
    {
      intent: 'vague',
      patterns: [
        /co gi ngon/,
        /co gi moi/,
        /hang gi hot/,
        /ban chay/,
        /duoc ua chuong/,
      ],
    },
  ];

  private readonly VAGUE_INTENT_MAP: Array<{
    patterns: RegExp[];
    categories: string[];
  }> = [
    {
      patterns: [
        /an gi/,
        /an gi ngon/,
        /an gi hom nay/,
        /nau gi/,
        /bua toi/,
        /bua trua/,
        /bua sang/,
        /thuc don/,
      ],
      categories: ['meat', 'seafood', 'vegetable', 'instant-food'],
    },
    {
      patterns: [/uong gi/, /khat/, /giai khat/, /mat mat/, /nuoc gi/],
      categories: ['beverage'],
    },
    { patterns: [/an vat/, /an choi/], categories: ['snack'] },
    {
      patterns: [/tre em/, /con nit/, /em be/, /cho be/],
      categories: ['dairy', 'snack'],
    },
    {
      patterns: [/don dep/, /ve sinh nha/, /lau nha/, /rua chen/],
      categories: ['cleaning'],
    },
    { patterns: [/thu cung/, /cho/, /meo/], categories: ['pet'] },
  ];

  private readonly ENGLISH_CATEGORY_ALIASES: Array<{
    dbName: string;
    label: string;
    synonyms: string[];
  }> = [
    {
      dbName: 'vegetable',
      label: 'Vegetables & fruit',
      synonyms: ['vegetable', 'vegetables', 'fruit', 'fruits', 'produce'],
    },
    {
      dbName: 'meat',
      label: 'Meat',
      synonyms: ['meat', 'beef', 'pork', 'chicken'],
    },
    {
      dbName: 'seafood',
      label: 'Seafood',
      synonyms: ['seafood', 'fish', 'shrimp'],
    },
    {
      dbName: 'dry-food',
      label: 'Dry goods',
      synonyms: ['dry food', 'dry goods'],
    },
    {
      dbName: 'spice',
      label: 'Spices',
      synonyms: ['spice', 'spices', 'seasoning'],
    },
    {
      dbName: 'beverage',
      label: 'Beverages',
      synonyms: ['beverage', 'beverages', 'drink', 'drinks'],
    },
    {
      dbName: 'snack',
      label: 'Snacks',
      synonyms: ['snack', 'snacks', 'candy'],
    },
    {
      dbName: 'frozen-food',
      label: 'Frozen foods',
      synonyms: ['frozen food', 'frozen foods'],
    },
    {
      dbName: 'instant-food',
      label: 'Instant foods',
      synonyms: ['instant food', 'instant foods', 'instant noodles'],
    },
    {
      dbName: 'dairy',
      label: 'Dairy',
      synonyms: ['dairy', 'milk', 'cheese', 'yogurt'],
    },
    {
      dbName: 'grain',
      label: 'Rice, grains & noodles',
      synonyms: ['rice', 'grain', 'grains', 'noodles'],
    },
    {
      dbName: 'houseware',
      label: 'Household goods',
      synonyms: ['houseware', 'household goods'],
    },
    {
      dbName: 'personal-care',
      label: 'Personal care',
      synonyms: ['personal care', 'toiletries'],
    },
    {
      dbName: 'cleaning',
      label: 'Home cleaning',
      synonyms: ['cleaning', 'home cleaning'],
    },
    {
      dbName: 'pet',
      label: 'Pet supplies',
      synonyms: ['pet', 'pet supplies', 'pet food'],
    },
  ];

  constructor(
    private readonly productService: ProductService,
    private readonly embeddingService: EmbeddingService,
    private readonly aiProvider: AIGatewayProvider,
    private readonly shoppingAgent: ShoppingAgentService,
  ) {
    this.logger.log(
      `AIService initialized (model: ${this.aiProvider.getModel()})`,
    );
  }

  // ─── Text Utilities ────────────────────────────────────────────────────────

  private normalize(str: string): string {
    return LanguageUtils.normalize(str);
  }

  private tokenize(str: string): string[] {
    return LanguageUtils.tokenize(str, STOPWORDS);
  }

  private formatCurrency(amount: number): string {
    return Math.round(amount).toLocaleString('vi-VN') + 'đ';
  }

  private getProductUnit(p: any): string {
    return (p.unit && String(p.unit).trim()) || 'kg';
  }

  // ─── Language Detection ────────────────────────────────────────────────────

  private hasVietnamese(text: string): boolean {
    return LanguageUtils.hasVietnamese(text);
  }

  private isPromptLeak(text: string): boolean {
    const norm = this.normalize(text);
    return LEAK_SIGNALS.some((signal) => norm.includes(this.normalize(signal)));
  }

  // ─── Intent Detection ──────────────────────────────────────────────────────

  private detectIntent(norm: string): IntentType {
    for (const { intent, patterns } of this.INTENT_PATTERNS) {
      if (patterns.some((p) => p.test(norm))) return intent;
    }
    return 'product_search';
  }

  private extractPeopleCount(norm: string): number | null {
    const match = norm.match(/(\d+)\s*(?:nguoi|people|persons?)/);
    if (match) return parseInt(match[1], 10);
    if (/hai nguoi|2 nguoi/.test(norm)) return 2;
    if (/ba nguoi|3 nguoi/.test(norm)) return 3;
    if (/bon nguoi|4 nguoi/.test(norm)) return 4;
    return null;
  }

  // ─── Product Search ────────────────────────────────────────────────────────

  private detectCategory(normText: string): CategoryMatch | null {
    for (const conf of this.ENGLISH_CATEGORY_ALIASES) {
      if (conf.synonyms.some((synonym) => normText.includes(synonym))) {
        return { dbName: conf.dbName, label: conf.label };
      }
    }
    for (const conf of this.CATEGORY_CONFIG) {
      const syns = conf.synonyms.map((s) => this.normalize(s));
      if (syns.some((s) => normText.includes(s))) {
        return { dbName: conf.dbName, label: conf.label };
      }
    }
    for (const conf of this.CATEGORY_CONFIG) {
      if (normText.includes(this.normalize(conf.dbName))) {
        return { dbName: conf.dbName, label: conf.label };
      }
    }
    return null;
  }

  private detectVagueIntent(normText: string): string[] | null {
    for (const mapping of this.VAGUE_INTENT_MAP) {
      if (mapping.patterns.some((p) => p.test(normText))) {
        return mapping.categories;
      }
    }
    return null;
  }

  private searchByKeyword(
    qTokens: string[],
    products: any[],
    limit = 4,
  ): any[] {
    if (!qTokens.length) return [];
    return products
      .map((p) => {
        const pTokens = this.tokenize(
          `${p.name || ''} ${p.category || ''} ${p.description || ''}`,
        );
        const overlap = pTokens.filter((t) => qTokens.includes(t)).length;
        return { p, score: overlap };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((x) => x.p);
  }

  private async searchByEmbedding(
    query: string,
    products: any[],
    limit = 4,
  ): Promise<any[]> {
    try {
      const qEmbed = await this.embeddingService.generateEmbedding(query);
      const scoredProducts = await Promise.all(
        products.map(async (p) => {
          // Recompute locally so embeddings created by the legacy provider do
          // not need a database migration before search remains consistent.
          const productText = `${p.name || ''} ${p.category || ''} ${p.description || ''}`;
          const productEmbedding =
            await this.embeddingService.generateEmbedding(productText);
          return { p, sim: MathUtils.cosine(qEmbed, productEmbedding) };
        }),
      );

      return scoredProducts
        .filter((x) => x.sim > this.MIN_SIMILARITY)
        .sort((a, b) => b.sim - a.sim)
        .slice(0, limit)
        .map((x) => {
          x.p.similarity = x.sim;
          return x.p;
        });
    } catch {
      this.logger.warn('Embedding search failed, skipping');
      return [];
    }
  }

  private getMealSuggestionProducts(allProducts: any[]): any[] {
    const mealCategories = [
      'meat',
      'seafood',
      'vegetable',
      'instant-food',
      'beverage',
    ];
    const result: any[] = [];
    for (const cat of mealCategories) {
      const found = allProducts
        .filter((p) => p.category === cat && p.stock > 0)
        .sort(() => 0.5 - Math.random())
        .slice(0, 1);
      result.push(...found);
    }
    return result.slice(0, 5);
  }

  private isOutOfScope(norm: string, products: any[]): boolean {
    const cat = this.detectCategory(norm);
    if (cat) return false;
    const qTokens = this.tokenize(norm);
    if (qTokens.length > 0) {
      const hasOverlap = products.some((p) => {
        const pTokens = this.tokenize(`${p.name || ''} ${p.category || ''}`);
        return pTokens.some((t) => qTokens.includes(t));
      });
      if (hasOverlap) return false;
    }
    if (products.length > 0 && products[0]?.similarity !== undefined) {
      if (products.some((p) => (p.similarity || 0) >= this.MIN_SIMILARITY))
        return false;
    }
    return true;
  }

  private async findRelevantProducts(
    trimmed: string,
    norm: string,
    intent: IntentType,
    allProducts: any[],
  ): Promise<{ products: any[]; isOutOfScope: boolean }> {
    this.logger.debug(`Finding products for: "${norm}" [intent: ${intent}]`);
    const inStockProducts = allProducts.filter((p) => p.stock > 0);
    const pool = inStockProducts.length > 0 ? inStockProducts : allProducts;

    if (intent === 'meal_suggestion') {
      const mealProducts = this.getMealSuggestionProducts(pool);
      if (mealProducts.length > 0)
        return { products: mealProducts, isOutOfScope: false };
    }

    if (intent === 'stock_inquiry') {
      const cat = this.detectCategory(norm);
      if (cat) {
        const found = pool
          .filter((p) => p.category === cat.dbName)
          .sort((a, b) => b.stock - a.stock)
          .slice(0, 4);
        if (found.length > 0) return { products: found, isOutOfScope: false };
      }
    }

    const cat = this.detectCategory(norm);
    if (cat) {
      const targetCat = cat.dbName.toLowerCase().normalize('NFC');
      const found = pool
        .filter(
          (p: any) =>
            String(p.category || '')
              .trim()
              .toLowerCase()
              .normalize('NFC') === targetCat,
        )
        .slice(0, 4);
      if (found.length > 0) return { products: found, isOutOfScope: false };
    }

    const vagueCategories = this.detectVagueIntent(norm);
    if (vagueCategories) {
      const found = pool
        .filter((p: any) => vagueCategories.includes(p.category))
        .sort(() => 0.5 - Math.random())
        .slice(0, 4);
      if (found.length > 0) return { products: found, isOutOfScope: false };
    }

    const qTokens = this.tokenize(norm);
    const keywordResults = this.searchByKeyword(qTokens, pool);
    let embeddingResults: any[] = [];
    if (keywordResults.length === 0) {
      embeddingResults = await this.searchByEmbedding(trimmed, pool);
    }
    const combinedResults =
      keywordResults.length > 0 ? keywordResults : embeddingResults;
    if (combinedResults.length === 0)
      return { products: [], isOutOfScope: true };
    const isOut = this.isOutOfScope(norm, combinedResults);
    return { products: combinedResults, isOutOfScope: isOut };
  }

  // ─── AI Text Generation ────────────────────────────────────────────────────

  private buildSystemPrompt(
    products: any[],
    intent: IntentType,
    norm: string,
    language: CustomerLanguage,
  ): string {
    const isEnglish = language === 'en';
    const productList = products
      .map((p) => {
        const stockNote =
          p.stock <= 0
            ? isEnglish
              ? '(OUT OF STOCK)'
              : '(HẾT HÀNG)'
            : p.stock <= this.LOW_STOCK_THRESHOLD
              ? isEnglish
                ? `(${p.stock} ${this.getProductUnit(p)} left - low stock)`
                : `(còn ${p.stock} ${this.getProductUnit(p)} - sắp hết)`
              : isEnglish
                ? '(in stock)'
                : '(còn hàng)';
        const priceNote =
          p.price < this.CHEAP_PRICE_THRESHOLD
            ? isEnglish
              ? ' - great price'
              : ' - giá rẻ'
            : '';
        return `- ${p.name}: ${this.formatCurrency(p.price)}/${this.getProductUnit(p)} ${stockNote}${priceNote}${p.description ? ' | ' + p.description : ''}`;
      })
      .join('\n');

    const peopleCount = this.extractPeopleCount(norm);
    const intentGuideMap: Record<string, string> = isEnglish
      ? {
          greeting: 'Greet the customer warmly and ask what they need.',
          price_inquiry:
            'State the price clearly and mention good value when relevant.',
          stock_inquiry:
            'State the stock status clearly and mention low stock.',
          compare: 'Compare 2-3 products and explain the differences.',
          meal_suggestion: `Suggest a practical meal for ${peopleCount ? `${peopleCount} people` : 'a family'} with a main dish, vegetables, and a side.`,
          out_of_stock_category:
            'Politely explain the product is unavailable and suggest an available category.',
        }
      : {
          greeting: 'Chào khách thân thiện, hỏi khách cần tìm gì.',
          price_inquiry: 'Nói rõ giá, nếu có giá tốt thì khuyến khích mua.',
          stock_inquiry:
            'Nói rõ tình trạng hàng. Nếu sắp hết thì tạo cảm giác gấp.',
          compare: 'So sánh 2-3 sản phẩm, chỉ ra điểm khác biệt.',
          meal_suggestion: `Đề xuất thực đơn cụ thể cho ${peopleCount ? `${peopleCount} người` : 'gia đình'}: món chính + rau + thêm.`,
          out_of_stock_category: 'Từ chối lịch sự, gợi ý danh mục cửa hàng có.',
        };

    if (isEnglish) {
      return [
        'You are a helpful sales assistant at XuanNha Xanh grocery store.',
        'Reply to the CUSTOMER in concise, friendly English.',
        intentGuideMap[intent] ||
          'Recommend suitable products with names, prices, and concise reasons.',
        'If the requested product is not sold, explain politely that the store specializes in groceries and household essentials.',
        'Only recommend products from the list below. Never invent product names.',
        '',
        'STORE PRODUCT LIST:',
        productList,
      ].join('\n');
    }

    return [
      'Bạn là nhân viên tư vấn bán hàng tại cửa hàng bách hóa XuanNha Xanh.',
      'Trả lời KHÁCH HÀNG bằng tiếng Việt có dấu, ngắn gọn, thân thiện. BẮT ĐẦU câu trả lời bằng "Dạ".',
      intentGuideMap[intent] ||
        'Tư vấn sản phẩm phù hợp: tên, giá, lý do nên mua.',
      'Nếu hỏi sản phẩm cửa hàng không bán → trả lời lịch sự rằng chuyên bách hóa thực phẩm, không bán món đó.',
      'Chỉ gợi ý sản phẩm nằm trong danh sách bên dưới. Không bịa tên sản phẩm.',
      '',
      'DANH SÁCH SẢN PHẨM CỬA HÀNG:',
      productList,
    ].join('\n');
  }

  private isResponseTooShort(text: string): boolean {
    return text.replace(/\s+/g, '').trim().length < 10;
  }

  private containsFakeProducts(reply: string, realProducts: any[]): boolean {
    if (reply.length < 30) return false;
    const fakeTriggers = [
      'san pham moi nhap',
      'hang ngoai nhap',
      'hang chinh hang',
    ];
    const replyNorm = this.normalize(reply);
    for (const trigger of fakeTriggers) {
      if (replyNorm.includes(this.normalize(trigger))) {
        const hasRealProduct = realProducts.some((p) =>
          replyNorm.includes(this.normalize(p.name)),
        );
        if (!hasRealProduct) return true;
      }
    }
    return false;
  }

  private async generateAIReply(
    userMsg: string,
    products: any[],
    intent: IntentType,
    norm: string,
    language: CustomerLanguage,
  ): Promise<string> {
    try {
      const systemPrompt = this.buildSystemPrompt(
        products,
        intent,
        norm,
        language,
      );
      const messages: AIChatMessage[] = [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMsg },
      ];

      const content = await this.aiProvider.chat(messages, {
        temperature: 0.7,
        maxTokens: 300,
      });

      if (this.isPromptLeak(content)) {
        this.logger.warn('Prompt leak detected, using fallback');
        return this.buildFallbackReply(products, intent, norm, language);
      }

      if (this.isResponseTooShort(content)) {
        this.logger.warn('Response too short, using fallback');
        return this.buildFallbackReply(products, intent, norm, language);
      }

      if (this.containsFakeProducts(content, products)) {
        this.logger.warn('AI hallucinated products, using fallback');
        return this.buildFallbackReply(products, intent, norm, language);
      }

      return (
        content || this.buildFallbackReply(products, intent, norm, language)
      );
    } catch (err) {
      this.logger.error('AI generation failed', err);
      return this.buildFallbackReply(products, intent, norm, language);
    }
  }

  // ─── Fallback Reply ───────────────────────────────────────────────────────

  private buildFallbackReply(
    products: any[],
    intent: IntentType,
    norm: string,
    language: CustomerLanguage,
  ): string {
    const formatCurrency = (amount: number): string =>
      Math.round(amount).toLocaleString('vi-VN') + 'đ';

    if (language === 'en') {
      if (intent === 'out_of_stock_category' || products.length === 0) {
        return 'Sorry, that item is not currently available. Would you like groceries or household essentials instead? 😊';
      }

      if (products.length === 1) {
        const p = products[0];
        const stockMessage =
          p.stock <= 0
            ? ' (out of stock)'
            : p.stock <= this.LOW_STOCK_THRESHOLD
              ? ` (${p.stock} ${this.getProductUnit(p)} left)`
              : '';
        const action =
          p.stock > 0
            ? 'Would you like to add it to your cart?'
            : 'Please take a look at another product.';
        return `${p.name} costs ${formatCurrency(p.price)}/${this.getProductUnit(p)}${stockMessage}. ${action} 😊`;
      }

      const available = products.filter((p) => p.stock > 0);
      const display = available.length > 0 ? available : products;
      const names = display
        .slice(0, 3)
        .map((p) => `${p.name} (${formatCurrency(p.price)})`)
        .join(', ');

      if (intent === 'meal_suggestion') {
        return `Here are a few meal options: ${names}. These products are currently available. 🍽️`;
      }
      if (intent === 'price_inquiry') {
        const p = display[0];
        return `${p.name} costs ${formatCurrency(p.price)}/${this.getProductUnit(p)}. Would you like to add it to your cart? 😊`;
      }
      if (intent === 'stock_inquiry') {
        const p = display[0];
        return `${p.name} currently has ${p.stock} ${this.getProductUnit(p)} in stock. How many would you like? 😊`;
      }
      return `We currently have ${names}. Take a look and choose what suits you. 😊`;
    }

    if (intent === 'out_of_stock_category' || products.length === 0) {
      const tokens = this.tokenize(norm);
      const queriedItem =
        tokens.length > 0 ? tokens[tokens.length - 1] : 'sản phẩm này';
      return `Dạ, bên em chuyên bán bách hóa thực phẩm nên không có ${queriedItem} ạ. Anh/chị cần mua thực phẩm hay đồ dùng gia đình không? 😊`;
    }

    if (products.length === 1) {
      const p = products[0];
      const stockMsg =
        p.stock <= 0
          ? ' (hết hàng)'
          : p.stock <= this.LOW_STOCK_THRESHOLD
            ? ` (còn ${p.stock} ${this.getProductUnit(p)})`
            : '';
      const cta =
        p.stock > 0
          ? 'Anh/chị có muốn đặt không?'
          : 'Anh/chị xem sản phẩm khác nha!';
      return `Dạ, ${p.name} có giá ${formatCurrency(p.price)}/${this.getProductUnit(p)}${stockMsg} ạ. ${cta} 😊`;
    }

    const available = products.filter((p) => p.stock > 0);
    const display = available.length > 0 ? available : products;

    switch (intent) {
      case 'meal_suggestion': {
        const names = display
          .slice(0, 3)
          .map((p) => `${p.name} (${formatCurrency(p.price)})`)
          .join(', ');
        return `Dạ, bên em gợi ý: ${names}. Đây là những sản phẩm tươi ngon đang có sẵn ạ! 🍽️ ${available.length > 0 ? 'Anh/chị xem thêm nha!' : ''}`;
      }
      case 'price_inquiry': {
        const p = display[0];
        return `Dạ, ${p.name} đang có giá ${formatCurrency(p.price)}/${this.getProductUnit(p)} ạ. Anh/chị muốn đặt không? 😊`;
      }
      case 'stock_inquiry': {
        const lowStock = display.filter(
          (p) => p.stock > 0 && p.stock <= this.LOW_STOCK_THRESHOLD,
        );
        if (lowStock.length > 0) {
          const p = lowStock[0];
          return `Dạ, ${p.name} còn ${p.stock} ${this.getProductUnit(p)} thôi ạ, anh/chị nhanh tay kẻo hết! 😊`;
        }
        return `Dạ, ${display
          .slice(0, 2)
          .map((p) => p.name)
          .join(', ')} đang có sẵn ạ. Anh/chị muốn đặt bao nhiêu? 😊`;
      }
      default: {
        const names = display
          .slice(0, 3)
          .map((p) => `${p.name} (${formatCurrency(p.price)})`)
          .join(', ');
        return `Dạ, bên em đang có ${names}. Anh/chị xem thử nha! 😊`;
      }
    }
  }

  // ─── Product Sanitize ─────────────────────────────────────────────────────

  private sanitizeProductForClient(p: any): SanitizedProduct {
    return {
      _id: p._id?.toString?.() || p._id,
      name: p.name || '',
      price: p.price || 0,
      stock: p.stock ?? 0,
      unit: this.getProductUnit(p),
      description: p.description || '',
      images: p.images || [],
      category: p.category || '',
      lowStock: p.stock > 0 && p.stock <= this.LOW_STOCK_THRESHOLD,
      cheapPrice: p.price < this.CHEAP_PRICE_THRESHOLD,
      outOfStock: p.stock <= 0,
      similarity: p.similarity,
    };
  }

  // ─── Add to Cart Detection ─────────────────────────────────────────────────

  private readonly ADD_TO_CART_PATTERNS = [
    /^(them|add|dat|mua|buy|get)\s+/,
    /^(lay)\s+/,
    /^toi muon (them|add|dat|mua|lay)\s+/,
    /^i (?:want|would like) to (?:add|buy|get)\s+/,
  ];

  private detectAddToCart(
    norm: string,
    original: string,
    allProducts: any[],
    language: CustomerLanguage,
  ): ChatResult | null {
    if (!this.ADD_TO_CART_PATTERNS.some((pattern) => pattern.test(norm))) {
      return null;
    }

    const addPatterns = [
      /^(?:them|add|dat|mua|lay|buy|get)\s+(?:combo\s+|bo\s+)?(.+)/,
      /^toi muon (?:them|add|dat|mua|lay)\s+(?:combo\s+|bo\s+)?(.+)/,
      /^i (?:want|would like) to (?:add|buy|get)\s+(?:a\s+|some\s+)?(.+)/,
    ];

    let targetTokens: string[] = [];
    for (const pattern of addPatterns) {
      const match = norm.match(pattern);
      if (match) {
        const raw = match[match.length - 1] || '';
        targetTokens = this.tokenize(raw);
        break;
      }
    }

    if (original.includes('combo') || original.includes('Combo')) {
      targetTokens = [...targetTokens, 'combo'];
    }
    if (targetTokens.length === 0) return null;

    const matched = allProducts
      .filter((p) => {
        const pTokens = this.tokenize(`${p.name} ${p.category}`);
        return targetTokens.some((t) => pTokens.includes(t));
      })
      .slice(0, 3);

    if (matched.length === 0) return null;

    const primary = matched[0];
    const reply =
      language === 'en'
        ? matched.length === 1
          ? `I added “${primary.name}” to your cart. Would you like anything else? 😊`
          : `I added “${primary.name}” and ${matched.length - 1} related item(s) to your cart. You can review them in the cart. 🛒`
        : matched.length === 1
          ? `Dạ, em đã thêm "${primary.name}" vào giỏ hàng cho anh/chị rồi ạ! Bạn có muốn thêm sản phẩm khác không? 😊`
          : `Dạ, em thêm "${primary.name}" và ${matched.length - 1} sản phẩm liên quan vào giỏ hàng cho anh/chị ạ! Bạn xem giỏ hàng để điều chỉnh nha! 🛒`;

    return {
      reply,
      products: matched.map((p) => this.sanitizeProductForClient(p)),
      addToCart: {
        productId: primary._id.toString(),
        productName: primary.name,
      },
    };
  }

  // ─── Main Chat Entry Point ─────────────────────────────────────────────────

  async chat(
    userMessage: string,
    userId: string,
    language: CustomerLanguage = 'vi',
  ): Promise<ChatResult> {
    try {
      const trimmed = (userMessage || '').trim();
      if (!trimmed) {
        return {
          reply:
            language === 'en'
              ? 'What would you like me to find for you? 😊'
              : 'Dạ, bạn cần em tìm giúp món gì ạ? 😊',
          products: [],
        };
      }

      const allProducts = await this.productService.listWithEmbedding();
      if (!allProducts?.length) {
        return {
          reply:
            language === 'en'
              ? 'The store does not have any products available right now. Please come back later. 🙇‍♀️'
              : 'Dạ, hiện tại cửa hàng chưa có sản phẩm nào, bạn quay lại sau nha! 🙇‍♀️',
          products: [],
        };
      }

      const norm = this.normalize(trimmed);
      const intent = this.detectIntent(norm);
      this.logger.debug(`Intent: ${intent}`);

      if (intent === 'greeting') {
        return {
          reply:
            language === 'en'
              ? 'Hello! I am the XuanNha Xanh shopping assistant. What can I help you find? 😊'
              : 'Dạ, chào anh/chị! Em là nhân viên tư vấn XuanNha Xanh. Anh/chị cần tìm sản phẩm gì ạ? 😊',
          products: [],
        };
      }

      const agentExecution = await this.shoppingAgent.planAndAdd(
        trimmed,
        userId,
        allProducts,
        language,
      );
      if (agentExecution) {
        return {
          reply: agentExecution.reply,
          products: agentExecution.products.map((product) =>
            this.sanitizeProductForClient(product),
          ),
          agent: agentExecution.agent,
        };
      }

      const addToCartResult = this.detectAddToCart(
        norm,
        trimmed,
        allProducts,
        language,
      );
      if (addToCartResult) return addToCartResult;

      const { products: relevantProducts, isOutOfScope } =
        await this.findRelevantProducts(trimmed, norm, intent, allProducts);

      const finalIntent = isOutOfScope ? 'out_of_stock_category' : intent;
      const finalProducts = isOutOfScope ? [] : relevantProducts;

      this.logger.log(`User: ${trimmed} | Intent: ${finalIntent}`);
      if (finalProducts.length) {
        this.logger.log(
          `Found: ${finalProducts.map((p) => p.name).join(', ')}`,
        );
      }

      const reply = await this.generateAIReply(
        trimmed,
        finalProducts,
        finalIntent,
        norm,
        language,
      );
      const clientProducts = finalProducts.map((p) =>
        this.sanitizeProductForClient(p),
      );

      this.logger.log(`Reply: ${reply}`);
      return { reply, products: clientProducts };
    } catch (error) {
      this.logger.error('AIService.chat critical error', error);
      return {
        reply:
          language === 'en'
            ? 'I am having trouble right now. Please try asking again in a moment. 🙇‍♀️'
            : 'Dạ, hiện tại em hơi bận xíu, bạn hỏi lại giúp em nha! 🙇‍♀️',
        products: [],
      };
    }
  }

  getQuickSuggestions(): string[] {
    return this.quickSuggestions;
  }
}
