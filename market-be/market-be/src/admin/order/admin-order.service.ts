import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Order, OrderDocument } from '../../schemas/order.schema';
import { PaginationQueryDto } from 'src/config/dto/pagination';
import { Product, ProductDocument } from '../../schemas/product.schema';
import { EventsGateway } from 'src/events/events.gateway';

@Injectable()
export class AdminOrderService {
  constructor(
    @InjectModel(Order.name) private model: Model<OrderDocument>,
    @InjectModel(Product.name) private productModel: Model<ProductDocument>,
    private eventsGateway: EventsGateway,
  ) {}

  async findAll(query: PaginationQueryDto) {
    const page = +query?.page || 1;
    const limit = +query?.limit || 10;
    const skip = (page - 1) * limit;

    const filterQuery: Record<string, any> = {};

    if (query.search && query.search.trim()) {
      const term = query.search.trim();
      const orConditions: Record<string, any>[] = [
        { 'userId.name': { $regex: term, $options: 'i' } },
        { 'userId.email': { $regex: term, $options: 'i' } },
      ];

      // ObjectId: 24-char hex string — query directly, not via regex
      if (/^[0-9a-fA-F]{24}$/.test(term)) {
        orConditions.push({ _id: new Types.ObjectId(term) });
      }

      filterQuery.$or = orConditions;
    }

    if (query.status) {
      filterQuery.status = query.status;
    }

    const [data, total] = await Promise.all([
      this.model
        .find(filterQuery)
        .sort({ createdAt: 'desc' })
        .skip(skip)
        .limit(limit)
        .populate('userId')
        .populate('promotionId')
        .populate('items.productId')
        .exec(),
      this.model.countDocuments(filterQuery),
    ]);

    return {
      data,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findOne(id: string) {
    const o = await this.model
      .findById(id)
      .populate('userId')
      .populate('items.productId')
      .populate('promotionId')
      .exec();
    if (!o) throw new NotFoundException('Order not found');
    return o;
  }

  // ============================
  // ✅ INVENTORY HELPERS
  // ============================

  private normalizeStatus(s: string) {
    return String(s || '')
      .trim()
      .toLowerCase();
  }

  /**
   * Các status được xem là "đã chốt đơn" => trừ kho
   * (bạn có thể đổi theo hệ status của bạn)
   */
  private isDeductStatus(status: string) {
    const s = this.normalizeStatus(status);
    return ['pending', 'paid', 'shipping', 'completed'].includes(s);
  }

  /**
   * Status huỷ => trả kho
   */
  private isCancelStatus(status: string) {
    const s = this.normalizeStatus(status);
    return ['cancelled'].includes(s);
  }

  /**
   * Lấy quantity từ item (vì schema item bạn chưa gửi, mình để fallback)
   * Nếu item của bạn tên khác (vd: qty) thì giữ y chang phần fallback là sẽ chạy.
   */
  private getItemQty(item: any): number {
    const q =
      item?.quantity ??
      item?.qty ??
      item?.count ??
      item?.amount ??
      item?.number ??
      0;

    const n = Number(q);
    return Number.isFinite(n) ? Math.floor(n) : 0;
  }

  private getItemProductId(item: any): string {
    const pid = item?.productId;

    // có thể là ObjectId hoặc object đã populate
    if (!pid) return '';
    if (typeof pid === 'string') return pid;
    if (pid?._id) return String(pid._id);
    return String(pid);
  }

  /**
   * Trừ kho (atomic): chỉ trừ nếu stock >= qty
   * Nếu không đủ => throw ConflictException
   */
  private async decreaseStockAtomic(productId: string, qty: number) {
    const updated = await this.productModel.findOneAndUpdate(
      { _id: new Types.ObjectId(productId), stock: { $gte: qty } },
      { $inc: { stock: -qty } },
      { new: true },
    );

    if (!updated) {
      const exists = await this.productModel.exists({
        _id: new Types.ObjectId(productId),
      });
      if (!exists) throw new NotFoundException('Product not found');
      throw new ConflictException('Sản phẩm không đủ tồn kho');
    }

    return updated;
  }

  /**
   * Trả kho
   */
  private async increaseStock(productId: string, qty: number) {
    const updated = await this.productModel.findByIdAndUpdate(
      productId,
      { $inc: { stock: qty } },
      { new: true },
    );
    if (!updated) throw new NotFoundException('Product not found');
    return updated;
  }

  /**
   * Apply trừ/trả kho theo items trong order
   * direction = -1 (trừ), +1 (trả)
   *
   * Lưu ý: đây là dạng "best-effort" không dùng transaction.
   * Nếu bạn dùng Mongo replica set, mình có thể nâng lên transaction cho chắc chắn 100%.
   */
  private async applyInventory(order: any, direction: 1 | -1) {
    const items = Array.isArray(order?.items) ? order.items : [];
    if (!items.length) return;

    // Validate trước
    for (const it of items) {
      const productId = this.getItemProductId(it);
      const qty = this.getItemQty(it);

      if (!productId) {
        throw new BadRequestException('Order item thiếu productId');
      }
      if (!qty || qty <= 0) {
        throw new BadRequestException('Order item thiếu quantity/qty hợp lệ');
      }
    }

    // Trừ / trả
    if (direction === -1) {
      // trừ kho: atomic từng sản phẩm
      for (const it of items) {
        const productId = this.getItemProductId(it);
        const qty = this.getItemQty(it);
        await this.decreaseStockAtomic(productId, qty);
      }
    } else {
      // trả kho
      for (const it of items) {
        const productId = this.getItemProductId(it);
        const qty = this.getItemQty(it);
        await this.increaseStock(productId, qty);
      }
    }
  }

  // ============================
  // ✅ UPDATE STATUS (+ AUTO INVENTORY)
  // ============================
  async updateStatus(id: string, status: string) {
    const nextStatus = this.normalizeStatus(status);

    // Lấy order hiện tại để biết status cũ + items
    const current = await this.model.findById(id).exec();
    if (!current) throw new NotFoundException('Order not found');

    const prevStatus = this.normalizeStatus((current as any).status);

    // 1) Nếu chuyển từ "chưa chốt" -> "đã chốt" => TRỪ KHO
    const needDeduct =
      !this.isDeductStatus(prevStatus) && this.isDeductStatus(nextStatus);

    // 2) Nếu chuyển từ "đã chốt" -> "huỷ" => TRẢ KHO
    const needRestore =
      this.isDeductStatus(prevStatus) && this.isCancelStatus(nextStatus);

    // Thực hiện inventory trước, nếu fail thì không update status
    if (needDeduct) {
      await this.applyInventory(current, -1);
    } else if (needRestore) {
      await this.applyInventory(current, 1);
    }

    // Update status
    const updated = await this.model
      .findByIdAndUpdate(id, { status: nextStatus }, { new: true })
      .populate('items.productId')
      .populate('userId')
      .exec();

    if (!updated) throw new NotFoundException('Order not found');

    // [REALTIME_REFRESH] Notify all connected clients (admin dashboard)
    this.eventsGateway.emitOrderUpdated(updated);

    return updated;
  }
}
