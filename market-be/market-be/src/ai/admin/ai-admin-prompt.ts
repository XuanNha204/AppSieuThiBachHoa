/**
 * AI Admin Prompt Manager
 * Centralized prompt templates for all AI Admin features.
 * Keeps prompts clean, versioned, and reusable.
 */

export interface IProductContext {
  name: string;
  category?: string;
  price?: number;
  unit?: string;
  description?: string;
  stock?: number;
}

export interface IOrderContext {
  totalRevenue: number;
  orderCount: number;
  avgOrderValue: number;
  topProducts: Array<{ name: string; sold: number; revenue: number }>;
  ordersByStatus: Record<string, number>;
  peakHours: number[];
}

export interface IInventoryContext {
  totalProducts: number;
  outOfStock: number;
  lowStock: number;
  topProducts: Array<{ name: string; stock: number; category: string }>;
  slowMoving: Array<{ name: string; stock: number; daysInStock: number }>;
}

export interface IAnalyticsContext {
  todayRevenue: number;
  weekRevenue: number;
  monthRevenue: number;
  todayOrders: number;
  weekOrders: number;
  topCategories: Array<{ category: string; revenue: number; growth: number }>;
  revenueByDay: Array<{ date: string; revenue: number }>;
}

// ─── Prompt Templates ──────────────────────────────────────────────────────────

export const PROMPTS = {
  /**
   * Generate AI insights for the admin dashboard.
   */
  dashboardInsights: (ctx: IAnalyticsContext) => `
Bạn là chuyên gia phân tích kinh doanh bách hóa cho hệ thống "Chợ Nhà Mình".
Dựa trên dữ liệu sau, hãy tạo 4-6 insight ngắn gọn bằng tiếng Việt có dấu.

Dữ liệu:
- Doanh thu hôm nay: ${ctx.todayRevenue.toLocaleString('vi-VN')}đ
- Doanh thu tuần này: ${ctx.weekRevenue.toLocaleString('vi-VN')}đ
- Doanh thu tháng: ${ctx.monthRevenue.toLocaleString('vi-VN')}đ
- Đơn hàng hôm nay: ${ctx.todayOrders}
- Đơn hàng tuần này: ${ctx.weekOrders}
- Danh mục hot: ${ctx.topCategories.map(c => `${c.category} (${c.growth > 0 ? '+' : ''}${c.growth}%)`).join(', ') || 'chưa có dữ liệu'}
- Doanh thu theo ngày: ${ctx.revenueByDay.map(d => `${d.date}: ${d.revenue.toLocaleString('vi-VN')}đ`).join(', ') || 'chưa có dữ liệu'}

YÊU CẦU:
1. Viết 4-6 insight, mỗi insight 1-2 câu
2. Mỗi insight phải có EMOJI phù hợp ở đầu
3. Insight phải THỰC TẾ, dựa trên dữ liệu trên
4. Gợi ý hành động cụ thể cho admin
5. Không bịa đặt số liệu
6. BẮT ĐẦU trả lời bằng tiếng Việt có dấu

Format trả lời (mỗi dòng là 1 insight):
💰 [insight]
📊 [insight]
⚡ [insight]
🎯 [insight]
📦 [insight]
🔮 [insight]
`,

  /**
   * Generate product description, keywords, and suggestions.
   */
  productAssistant: (product: IProductContext) => `
Bạn là chuyên gia marketing bách hóa cho cửa hàng "Chợ Nhà Mình".
Dựa trên thông tin sản phẩm sau, hãy tạo nội dung marketing.

Sản phẩm: ${product.name}
Danh mục: ${product.category || 'chưa xác định'}
Giá tham khảo: ${product.price ? product.price.toLocaleString('vi-VN') + 'đ' : 'chưa có'}
Đơn vị: ${product.unit || 'kg'}
Mô tả hiện tại: ${product.description || 'chưa có'}

YÊU CẦU:
1. Viết mô tả sản phẩm 2-3 câu, HẤP DẪN, thuyết phục mua hàng (tiếng Việt có dấu)
2. Đề xuất 5-8 tags/keywords cho SEO (tiếng Việt, không dấu, cách nhau bằng dấu phẩy)
3. Đề xuất danh mục phù hợp nhất (chọn trong: vegetable, meat, seafood, dry-food, spice, beverage, snack, frozen-food, instant-food, dairy, grain, houseware, personal-care, cleaning, pet)
4. Đề xuất 3 combo sản phẩm bán kèm (tên sản phẩm bách hóa phổ biến)

Format trả lời (JSON):
{
  "description": "mô tả 2-3 câu tiếng Việt",
  "tags": ["tag1", "tag2", "..."],
  "suggestedCategory": "category-key",
  "comboSuggestions": ["sản phẩm 1", "sản phẩm 2", "sản phẩm 3"]
}
`,

  /**
   * Inventory analysis and restock recommendations.
   */
  inventoryAnalysis: (ctx: IInventoryContext) => `
Bạn là chuyên gia quản lý kho bách hóa cho "Chợ Nhà Mình".
Phân tích dữ liệu kho và đưa ra khuyến nghị.

Dữ liệu kho:
- Tổng sản phẩm: ${ctx.totalProducts}
- Hết hàng: ${ctx.outOfStock} sản phẩm
- Sắp hết (< 5 cái): ${ctx.lowStock} sản phẩm
- Sản phẩm tồn kho lâu (bán chậm): ${ctx.slowMoving.map(p => `${p.name} (còn ${p.stock}, ${p.daysInStock} ngày)`).join(', ') || 'không có'}

YÊU CẦU:
1. Phân tích 3-5 điểm chính về tình trạng kho
2. Đề xuất 3-5 sản phẩm cần nhập hàng gấp (kèm số lượng đề xuất)
3. Đề xuất 2-3 sản phẩm nên giảm giá hoặc làm khuyến mãi (bán chậm)
4. Đề xuất 2-3 sản phẩm nên đẩy mạnh bán (đang hot)

Format trả lời (mỗi dòng là 1 mục, cách nhau bằng dấu |):
PHÂN_TÍCH|[insight 1]
PHÂN_TÍCH|[insight 2]
PHÂN_TÍCH|[insight 3]
NHẬP_HÀNG|[tên sản phẩm]|[số lượng đề xuất]|[lý do]
GIẢM_GIÁ|[tên sản phẩm]|[lý do]|[đề xuất giảm %]
ĐẨY_BÁN|[tên sản phẩm]|[lý do]
`,

  /**
   * Admin chatbot for business queries.
   */
  adminChat: (question: string, dataContext: string) => `
Bạn là trợ lý AI quản lý cửa hàng bách hóa "Chợ Nhà Mình".
Trả lời câu hỏi của admin dựa trên dữ liệu cửa hàng.

Câu hỏi: ${question}

Dữ liệu cửa hàng:
${dataContext}

YÊU CẦU:
1. Trả lời NGẮN GỌN, THỰC TẾ bằng tiếng Việt có dấu
2. Sử dụng EMOJI phù hợp
3. Nếu câu hỏi không liên quan đến cửa hàng, trả lời lịch sự rằng bạn chỉ hỗ trợ quản lý cửa hàng
4. Đưa ra con số cụ thể nếu có trong dữ liệu
5. Gợi ý hành động nếu phù hợp
6. BẮT ĐẦU câu trả lời bằng "Dạ, "
`,

  /**
   * Sales prediction for next week.
   */
  salesPrediction: (ctx: IAnalyticsContext) => `
Bạn là chuyên gia dự báo kinh doanh cho cửa hàng bách hóa "Chợ Nhà Mình".
Dựa trên dữ liệu lịch sử, hãy dự đoán và đề xuất.

Dữ liệu lịch sử:
- Doanh thu tuần này: ${ctx.weekRevenue.toLocaleString('vi-VN')}đ
- Đơn hàng tuần này: ${ctx.weekOrders}
- Doanh thu theo ngày: ${ctx.revenueByDay.map(d => `${d.date}: ${d.revenue.toLocaleString('vi-VN')}đ`).join(', ') || 'chưa có'}
- Danh mục tăng trưởng: ${ctx.topCategories.map(c => `${c.category} (${c.growth > 0 ? '+' : ''}${c.growth}%)`).join(', ') || 'chưa có'}

YÊU CẦU:
1. Dự đoán doanh thu tuần sau (khoảng bao nhiêu)
2. Dự đoán 2-3 danh mục sẽ hot tuần sau
3. Đề xuất 3-5 sản phẩm nên tập trung bán tuần sau
4. Đề xuất 1-2 khuyến mãi phù hợp

Format trả lời (mỗi dòng là 1 mục):
DỰ_BÁO|${ctx.weekRevenue.toLocaleString('vi-VN')}đ - ${Math.round(ctx.weekRevenue * 1.2).toLocaleString('vi-VN')}đ
HOT_CATEGORY|[danh mục 1]|[lý do]
HOT_CATEGORY|[danh mục 2]|[lý do]
SẢN_PHẨM_NÊN_BÁN|[tên]|[lý do]
KHUYẾN_MÃI|[đề xuất]|[lý do]
`,

  /**
   * Smart notification content generation.
   */
  notificationContent: (notificationType: string, data: string) => `
Bạn là chuyên gia marketing cho cửa hàng bách hóa "Chợ Nhà Mình".
Tạo nội dung thông báo cho admin.

Loại thông báo: ${notificationType}
Dữ liệu: ${data}

YÊU CẦU:
1. Viết TIÊU ĐỀ thông báo (ngắn, dưới 50 ký tự)
2. Viết NỘI DUNG chi tiết (1-2 câu, có emoji)
3. Đề xuất CẤP ĐỘ: urgent | normal | info
4. Đề xuất HÀNH ĐỘNG: admin nên làm gì

Format trả lời:
TIÊU_ĐỀ|[nội dung tiêu đề]
NỘI_DUNG|[nội dung chi tiết]
CẤP_ĐỘ|[urgent|normal|info]
HÀNH_ĐỘNG|[hành động admin nên làm]
`,

  /**
   * Customer insight generation.
   */
  customerInsight: (orderData: string) => `
Bạn là chuyên gia phân tích hành vi khách hàng cho "Chợ Nhà Mình".
Phân tích dữ liệu đơn hàng để đưa ra insights.

Dữ liệu đơn hàng:
${orderData}

YÊU CẦU:
1. Phân tích 3-5 insight về hành vi khách hàng
2. Xác định nhóm sản phẩm được mua cùng nhau nhiều nhất
3. Đề xuất chiến lược upsell/cross-sell
4. Xác định khung giờ mua hàng phổ biến

Format trả lời (mỗi dòng là 1 insight):
💡 [insight về hành vi]
🛒 [insight về sản phẩm]
⏰ [insight về thời gian]
📈 [insight về xu hướng]
🎯 [đề xuất chiến lược]
`,
} as const;

export type PromptType = keyof typeof PROMPTS;
