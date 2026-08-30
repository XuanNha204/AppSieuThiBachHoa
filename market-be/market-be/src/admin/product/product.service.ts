import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model } from "mongoose";
import { Product, ProductDocument } from "../../schemas/product.schema";
import {
  CreateProductDto,
  UpdateProductDto,
} from "./dto/product.dto";
import { PaginationQueryDto } from "src/config/dto/pagination";
import { EmbeddingService } from "src/ai/embedding.service";
import { EventsGateway } from "src/events/events.gateway";
import { InventoryTransactionService } from "../../inventory-transactions/inventory-transaction.service";
import { InventoryTransactionType } from "../../inventory-transactions/inventory-transaction.schema";
import * as ExcelJS from "exceljs";
import {
  CATEGORY_VALUES_SET,
  CATEGORY_LABELS_TO_VALUES,
  normalizeCategory,
} from "../../config/constants/category";

@Injectable()
export class ProductService {
  constructor(
    @InjectModel(Product.name) private productModel: Model<ProductDocument>,
    private embeddingService: EmbeddingService,
    private eventsGateway: EventsGateway,
    private readonly inventoryTxService: InventoryTransactionService,
  ) {}

  private removeDiacritics(str: string): string {
    if (!str) return "";
    return str
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D");
  }

  buildText(p: Product): string {
    const name = p.name || "";
    const category = p.category || "";
    const noAccentName = this.removeDiacritics(name.toLowerCase());
    const noAccentCategory = this.removeDiacritics(category.toLowerCase());

    const englishKeywords: string[] = [];
    if (noAccentName.includes("thit bo")) englishKeywords.push("beef");
    if (noAccentName.includes("bo my")) englishKeywords.push("beef");
    if (noAccentName.includes("thit heo") || noAccentName.includes("thit lon"))
      englishKeywords.push("pork");
    if (noAccentName.includes("thit ga")) englishKeywords.push("chicken");
    if (noAccentName.includes("ca ")) englishKeywords.push("fish");
    if (noAccentName.includes("tom")) englishKeywords.push("shrimp");
    if (noAccentName.includes("gao")) englishKeywords.push("rice");
    if (noAccentName.includes("rau")) englishKeywords.push("vegetable");
    if (noAccentName.includes("trung")) englishKeywords.push("egg");
    if (noAccentName.includes("sua")) englishKeywords.push("milk");
    if (noAccentName.includes("duong")) englishKeywords.push("sugar");

    const englishHint = englishKeywords.length
      ? `Từ khóa tiếng Anh liên quan: ${englishKeywords.join(", ")}`
      : "";

    return `
Tên sản phẩm: ${name}
Tên không dấu: ${noAccentName}
Đơn vị: ${p.unit || "Không có"}
Giá bán: ${p.price}đ
Mô tả: ${p.description || "Không có mô tả"}
Danh mục: ${category || "Không có danh mục"}
Danh mục không dấu: ${noAccentCategory}
Số lượng tồn kho: ${p.stock}
${englishHint}
`.trim();
  }

  async create(dto: CreateProductDto) {
    if (dto.stock !== undefined && Number(dto.stock) < 0) {
      throw new BadRequestException("Tồn kho không được âm");
    }

    // Normalize category — handles old values, typos, Vietnamese labels
    if (dto.category) {
      dto.category = normalizeCategory(dto.category);
    }

    if (dto.images && Array.isArray(dto.images)) {
      dto.images = dto.images.filter((img) => {
        if (!img || typeof img !== "string") return false;
        return !img.startsWith("http://") && !img.startsWith("https://");
      });
    }

    const product = await this.productModel.create(dto);

    const text = this.buildText(product);
    product.embedding = await this.embeddingService.generateEmbedding(text);

    await product.save();
    this.eventsGateway.emitProductUpdate();
    return product;
  }

  async findAll(query: PaginationQueryDto) {
    const page = +query?.page || 1;
    const limit = +query?.limit || 100;
    const skip = (page - 1) * limit;

    const searchQuery = query.search
      ? { name: { $regex: query.search, $options: "i" } }
      : {};

    const [data, total] = await Promise.all([
      this.productModel
        .find(searchQuery)
        .sort({ createdAt: "desc" })
        .skip(skip)
        .limit(limit)
        .exec(),
      this.productModel.countDocuments(searchQuery),
    ]);

    return { data, total, page, totalPages: Math.ceil(total / limit) };
  }

  async findOne(id: string) {
    const p = await this.productModel.findById(id).exec();
    if (!p) throw new NotFoundException("Không tìm thấy sản phẩm");
    return p;
  }

  async update(id: string, dto: UpdateProductDto) {
    if (dto.stock !== undefined && Number(dto.stock) < 0) {
      throw new BadRequestException("Tồn kho không được âm");
    }

    // Normalize category — handles old values, typos, Vietnamese labels
    if (dto.category) {
      dto.category = normalizeCategory(dto.category);
    }

    if (dto.images && Array.isArray(dto.images)) {
      dto.images = dto.images.filter((img) => {
        if (!img || typeof img !== "string") return false;
        return !img.startsWith("http://") && !img.startsWith("https://");
      });
    }

    const product = await this.productModel.findByIdAndUpdate(id, dto, {
      new: true,
    });

    if (!product) throw new NotFoundException("Không tìm thấy sản phẩm");

    const text = this.buildText(product);
    product.embedding = await this.embeddingService.generateEmbedding(text);

    await product.save();
    this.eventsGateway.emitProductUpdate();
    return product;
  }

  async delete(id: string) {
    const p = await this.productModel.findByIdAndDelete(id).exec();
    if (!p) throw new NotFoundException("Không tìm thấy sản phẩm");
    this.eventsGateway.emitProductUpdate();
    return { deleted: true };
  }

  async deleteAll(): Promise<{ deletedCount: number }> {
    const result = await this.productModel.deleteMany({}).exec();
    this.eventsGateway.emitProductUpdate();
    return { deletedCount: result.deletedCount };
  }

  async listWithEmbedding() {
    const products = await this.productModel.find().lean();

    // Embeddings are now generated locally at query time, so products without
    // a stored legacy embedding must still be visible to chat and the agent.
    return products.map((p) => ({
      ...p,
      embedding: Array.isArray((p as any).embedding)
        ? (p as any).embedding.map((x: any) => Number(x))
        : [],
    }));
  }

  async setStock(id: string, stock: number) {
    const product = await this.productModel.findById(id);
    if (!product) throw new NotFoundException("Không tìm thấy sản phẩm");

    product.stock = Math.floor(stock);

    const text = this.buildText(product);
    product.embedding = await this.embeddingService.generateEmbedding(text);

    await product.save();
    this.eventsGateway.emitProductUpdate();
    return product;
  }

  async adjustStock(id: string, delta: number) {
    delta = Math.floor(delta);
    if (delta === 0) throw new BadRequestException("delta không hợp lệ");

    if (delta < 0) {
      const updated = await this.productModel.findOneAndUpdate(
        { _id: id, stock: { $gte: Math.abs(delta) } },
        { $inc: { stock: delta } },
        { new: true },
      );

      if (!updated) {
        const exists = await this.productModel.exists({ _id: id });
        if (!exists) throw new NotFoundException("Không tìm thấy sản phẩm");
        throw new ConflictException("Không đủ tồn kho để trừ");
      }

      const text = this.buildText(updated as any);
      (updated as any).embedding =
        await this.embeddingService.generateEmbedding(text);
      await (updated as any).save();
      this.eventsGateway.emitProductUpdate();
      return updated;
    }

    const updated = await this.productModel.findByIdAndUpdate(
      id,
      { $inc: { stock: delta } },
      { new: true },
    );
    if (!updated) throw new NotFoundException("Không tìm thấy sản phẩm");

    const text = this.buildText(updated as any);
    (updated as any).embedding =
      await this.embeddingService.generateEmbedding(text);
    await (updated as any).save();
    this.eventsGateway.emitProductUpdate();
    return updated;
  }

  async decreaseStockAtomic(productId: string, quantity: number) {
    quantity = Math.floor(quantity);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new BadRequestException("quantity không hợp lệ");
    }

    const product = await this.productModel.findById(productId);
    if (!product) throw new NotFoundException("Không tìm thấy sản phẩm");
    const beforeStock = product.stock;

    const updated = await this.productModel.findOneAndUpdate(
      { _id: productId, stock: { $gte: quantity } },
      { $inc: { stock: -quantity } },
      { new: true },
    );

    if (!updated) {
      const exists = await this.productModel.exists({ _id: productId });
      if (!exists) throw new NotFoundException("Không tìm thấy sản phẩm");
      throw new ConflictException("Sản phẩm không đủ tồn kho");
    }

    const text = this.buildText(updated as any);
    (updated as any).embedding =
      await this.embeddingService.generateEmbedding(text);
    await (updated as any).save();
    this.eventsGateway.emitProductUpdate();

    await this.inventoryTxService.log({
      productId,
      type: InventoryTransactionType.RESERVE,
      quantity,
      beforeStock,
      afterStock: updated.stock,
      reason: 'Order placed — stock reserved',
      triggeredBy: 'SYSTEM',
    });

    return updated;
  }

  async increaseStockAtomic(productId: string, quantity: number) {
    quantity = Math.floor(quantity);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new BadRequestException("quantity không hợp lệ");
    }

    const product = await this.productModel.findById(productId);
    if (!product) throw new NotFoundException("Không tìm thấy sản phẩm");
    const beforeStock = product.stock;

    const updated = await this.productModel.findByIdAndUpdate(
      productId,
      { $inc: { stock: quantity } },
      { new: true },
    );
    if (!updated) throw new NotFoundException("Không tìm thấy sản phẩm");

    const text = this.buildText(updated as any);
    (updated as any).embedding =
      await this.embeddingService.generateEmbedding(text);
    await (updated as any).save();
    this.eventsGateway.emitProductUpdate();

    await this.inventoryTxService.log({
      productId,
      type: InventoryTransactionType.RESTOCK,
      quantity,
      beforeStock,
      afterStock: updated.stock,
      reason: 'Stock restored — order cancelled',
      triggeredBy: 'SYSTEM',
    });

    return updated;
  }

  // =========================================================
  // ✅ IMPORT EXCEL — FORMAT MỚI
  // Cột: tên sản phẩm | đơn vị | mô tả | giá tiền | số lượng | danh mục | link ảnh
  // =========================================================

  async importExcel(file: Express.Multer.File) {
    if (!file) throw new BadRequestException("Không tìm thấy file Excel");

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(file.buffer);
    const worksheet = workbook.worksheets[0];

    if (!worksheet) throw new BadRequestException("File Excel trống");

    const results = {
      successCount: 0,
      totalRows: 0,
      errors: [] as { row: number; error: string }[],
    };

    const productDataList: {
      name: string;
      unit?: string;
      description?: string;
      price: number;
      stock?: number;
      category?: string;
      images?: string[];
    }[] = [];

    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber <= 1) return; // Skip header row
      results.totalRows++;

      const rowErrors: string[] = [];

      // Cột 1: tên sản phẩm (bắt buộc)
      const productName = String(row.getCell(1).text ?? "").trim();
      // Cột 2: đơn vị
      const unitRaw = String(row.getCell(2).text ?? "").trim();
      // Cột 3: mô tả
      const description = String(row.getCell(3).text ?? "").trim();
      // Cột 4: giá tiền
      const price = Number(row.getCell(4).value);
      // Cột 5: số lượng
      const stock = Number(row.getCell(5).value);
      // Cột 6: danh mục
      const categoryRaw = String(row.getCell(6).text ?? "").trim();
      // Cột 7: link ảnh
      const imagesRaw = String(row.getCell(7).text ?? "").trim();

      // ---- Validate ----
      if (!productName) {
        rowErrors.push("Thiếu tên sản phẩm");
      }

      if (isNaN(price) || price <= 0) {
        rowErrors.push("Giá phải lớn hơn 0");
      }

      if (isNaN(stock) || stock < 0) {
        rowErrors.push("Số lượng tồn kho phải >= 0");
      }

      // Validate đơn vị (chấp nhận mọi giá trị tự do)
      const normalizedUnit = unitRaw || undefined;

      // Normalize danh mục — chấp nhận English key, Vietnamese label, hoặc legacy values
      let normalizedCategory: string | undefined;
      if (categoryRaw) {
        const normalized = normalizeCategory(categoryRaw);
        if (normalized === "instant-food" && categoryRaw && !CATEGORY_LABELS_TO_VALUES[categoryRaw] && !CATEGORY_VALUES_SET.has(categoryRaw as any)) {
          // Only warn if the input was not a known category at all
          console.warn(`[Excel Import] Category "${categoryRaw}" normalized to "${normalized}"`);
        }
        normalizedCategory = normalized;
      }

      // Validate images
      let images: string[] = [];
      if (imagesRaw) {
        const rawUrls = imagesRaw.split(",");
        const validUrls: string[] = [];
        const invalidUrls: string[] = [];

        for (const img of rawUrls) {
          const trimmed = img.trim();
          if (!trimmed) continue;
          const isValid = trimmed.startsWith("http://") || trimmed.startsWith("https://");
          if (isValid) {
            validUrls.push(trimmed);
          } else {
            invalidUrls.push(trimmed);
          }
        }

        if (invalidUrls.length > 0 && validUrls.length === 0) {
          rowErrors.push(`Link ảnh không hợp lệ (không có http/https): ${invalidUrls.join(", ")}`);
        } else {
          images = validUrls;
          if (invalidUrls.length > 0) {
            rowErrors.push(`Bỏ qua ảnh không hợp lệ: ${invalidUrls.join(", ")}`);
          }
        }
      }

      if (rowErrors.length > 0) {
        results.errors.push({ row: rowNumber, error: rowErrors.join("; ") });
        return;
      }

      productDataList.push({
        name: productName,
        unit: normalizedUnit,
        description: description || undefined,
        price,
        stock: isNaN(stock) ? 0 : stock,
        category: normalizedCategory,
        images,
      });
    });

    // Lưu vào database
    for (const data of productDataList) {
      try {
        let product = await this.productModel.findOne({ name: data.name });

        if (product) {
          product.description = data.description ?? product.description;
          product.unit = data.unit ?? product.unit;
          product.price = data.price;
          product.stock = data.stock ?? product.stock;
          product.category = data.category ?? product.category;
          if (data.images.length > 0) {
            product.images = data.images;
          }
        } else {
          product = new this.productModel(data);
        }

        const text = this.buildText(product);
        product.embedding = await this.embeddingService.generateEmbedding(text);

        await product.save();
        results.successCount++;
      } catch (err: any) {
        results.errors.push({
          row: 0,
          error: `Lỗi xử lý "${data.name}": ${err.message}`,
        });
      }
    }

    this.eventsGateway.emitProductUpdate();
    return {
      message: `Nhập dữ liệu hoàn tất. Thành công: ${results.successCount}/${results.totalRows}`,
      ...results,
    };
  }
}
