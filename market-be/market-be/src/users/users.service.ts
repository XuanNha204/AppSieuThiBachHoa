import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcrypt';
import { Model, Types } from 'mongoose';
import { User, UserDocument } from '../schemas/user.schema';

import {
  AddCartDto,
  CreateOrderDto,
  UpdateProfileDto,
} from './dto/update-profile.dto';
import { Product, ProductDocument } from 'src/schemas/product.schema';
import { Cart, CartDocument } from 'src/schemas/cart.schema';
import { Order, OrderDocument } from 'src/schemas/order.schema';
import { PaginationQueryDto } from 'src/config/dto/pagination';
import { Promotion, PromotionDocument } from 'src/schemas/promotion.schema';
import * as dayjs from 'dayjs';
import { EventsGateway } from 'src/events/events.gateway';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);
  // 3 voucher mặc định – nhận diện theo CODE (như bạn đặt trong admin)
  private readonly NEW_MEMBER_CODE = 'Thành viên mới';
  private readonly FIRST_ORDER_CODE = 'Đơn hàng đầu tiên';
  private readonly WEEKLY_VOUCHER_CODE = 'Voucher mỗi tuần';

  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    @InjectModel(Product.name) private productModel: Model<ProductDocument>,
    @InjectModel(Cart.name) private cartModel: Model<CartDocument>,
    @InjectModel(Order.name) private orderModel: Model<OrderDocument>,
    @InjectModel(Promotion.name)
    private promotionModel: Model<PromotionDocument>,
    private eventsGateway: EventsGateway,
  ) {}

  async validateUser(email: string, password: string): Promise<any> {
    const user = await this.findByEmail(email.toLowerCase());
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }
    const passwordMatches = await bcrypt.compare(password, user.password);
    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid credentials');
    }
    const data = {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
    };
    return data;
  }

  // Create a new user
  async create(userData: Partial<User>): Promise<User> {
    const data = {
      ...userData,
      email: userData.email?.trim().toLowerCase(),
    };
    const newUser = new this.userModel(data);
    return newUser.save();
  }

  // Find a user by ID
  async findById(userId: string): Promise<User> {
    const user = await this.userModel.findById(userId).exec();
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  // Find a user by email
  async findByEmail(email: string): Promise<UserDocument | null> {
    const normalizedEmail = email.trim().toLowerCase();
    const escapedEmail = normalizedEmail.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return this.userModel
      .findOne({ email: new RegExp(`^${escapedEmail}$`, 'i') })
      .exec();
  }

  // Update user information
  async update(userId: string, updateData: Partial<User>): Promise<User> {
    const updatedUser = await this.userModel
      .findByIdAndUpdate(userId, updateData, { new: true })
      .exec();
    if (!updatedUser) {
      throw new NotFoundException('User not found');
    }
    return updatedUser;
  }

  // Get all users (for admin)
  async findAll(): Promise<User[]> {
    return this.userModel.find().sort({ createdAt: 'desc' }).exec();
  }

  async linkSocialProvider(
    userId: string,
    provider: 'google' | 'facebook',
    providerId: string,
    avatar?: string,
  ): Promise<UserDocument> {
    const providerIdField = provider === 'google' ? 'googleId' : 'facebookId';
    const providerOwner = await this.userModel
      .findOne({
        [providerIdField]: providerId,
        _id: { $ne: new Types.ObjectId(userId) },
      })
      .exec();

    if (providerOwner) {
      throw new ConflictException('AUTH_SOCIAL_ACCOUNT_IN_USE');
    }

    const setData: Record<string, string> = {
      [providerIdField]: providerId,
    };
    if (avatar) setData.avatar = avatar;

    const updatedUser = await this.userModel
      .findByIdAndUpdate(
        userId,
        {
          $set: setData,
          $addToSet: { authProviders: provider },
        },
        { new: true },
      )
      .exec();

    if (!updatedUser) throw new NotFoundException('AUTH_ACCOUNT_NOT_FOUND');
    return updatedUser;
  }

  async getProfile(userId: string): Promise<UserDocument> {
    const user = await this.userModel.findById(userId).exec();
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async updateProfile(
    userId: string,
    dto: UpdateProfileDto,
  ): Promise<UserDocument> {
    const updatedUser = await this.userModel
      .findByIdAndUpdate(userId, dto, { new: true })
      .exec();
    if (!updatedUser) throw new NotFoundException('User not found');
    return updatedUser;
  }

  async findProducts(query: PaginationQueryDto) {
    const page = +query?.page || 1;
    const limit = +query?.limit || 10;
    const skip = (page - 1) * limit;
    const searchQuery = query.search
      ? { name: { $regex: query.search, $options: 'i' } }
      : {};

    const [data, total] = await Promise.all([
      this.productModel
        .find(searchQuery)
        .sort({ createdAt: 'desc' })
        .skip(skip)
        .limit(limit)
        .exec(),
      this.productModel.countDocuments(searchQuery),
    ]);

    return {
      data,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findProduct(id: string) {
    return this.productModel.findById(id);
  }

  async addToCart(userId: string, dto: AddCartDto) {
    const product = await this.productModel.findById(dto.productId);
    if (!product) throw new NotFoundException('Product not found');

    // 1. Kiểm tra và trừ kho (Reserve)
    await this.decreaseStockAtomic(product._id.toString(), dto.quantity);

    let cart = await this.cartModel.findOne({
      userId: new Types.ObjectId(userId),
    });
    if (!cart) {
      cart = await this.cartModel.create({
        userId: new Types.ObjectId(userId),
        items: [],
      });
    }

    const updateResult = await this.cartModel.updateOne(
      { _id: cart._id, 'items.productId': new Types.ObjectId(dto.productId) },
      { $inc: { 'items.$.quantity': dto.quantity } },
    );

    if (updateResult.matchedCount === 0) {
      await this.cartModel.updateOne(
        { _id: cart._id },
        {
          $push: {
            items: {
              productId: new Types.ObjectId(dto.productId),
              quantity: dto.quantity,
            },
          },
        },
      );
    }

    this.eventsGateway.emitProductUpdate(); // Thông báo để Home cập nhật stock hiển thị
    return this.cartModel.findById(cart._id).populate('items.productId');
  }

  async getCart(userId: string) {
    const cart = await this.cartModel
      .findOne({ userId: new Types.ObjectId(userId) })
      .populate('items.productId');

    if (cart) {
      const originalLength = cart.items.length;
      cart.items = cart.items.filter((item) => item.productId != null) as any;
      if (cart.items.length !== originalLength) {
        await cart.save();
      }
    }
    return cart;
  }

  async updateCart(userId: string, productId: string, quantity: number) {
    const productObjectId = new Types.ObjectId(productId);
    const cart = await this.cartModel.findOne({
      userId: new Types.ObjectId(userId),
    });
    if (!cart) throw new BadRequestException('Cart not found');

    const item = cart.items.find((it) => it.productId.toString() === productId);
    if (!item) throw new BadRequestException('Product not in cart');

    const diff = quantity - item.quantity;

    if (diff > 0) {
      // Tăng số lượng -> Trừ thêm kho
      await this.decreaseStockAtomic(productId, diff);
    } else if (diff < 0) {
      // Giảm số lượng -> Cộng lại kho
      await this.productModel.updateOne(
        { _id: productObjectId },
        { $inc: { stock: Math.abs(diff) } },
      );
    }

    await this.cartModel.updateOne(
      {
        userId: new Types.ObjectId(userId),
        'items.productId': productObjectId,
      },
      { $set: { 'items.$.quantity': quantity } },
    );

    this.eventsGateway.emitProductUpdate();
    return this.cartModel
      .findOne({ userId: new Types.ObjectId(userId) })
      .populate('items.productId');
  }

  async removeCart(userId: string, productId: string) {
    const productObjectId = new Types.ObjectId(productId);
    const cart = await this.cartModel.findOne({
      userId: new Types.ObjectId(userId),
    });
    if (!cart) throw new BadRequestException('Cart not found');

    const item = cart.items.find((it) => it.productId.toString() === productId);

    if (item) {
      // Hoàn trả tồn kho
      await this.productModel.updateOne(
        { _id: productObjectId },
        { $inc: { stock: item.quantity } },
      );
    }

    await this.cartModel.updateOne(
      { userId: new Types.ObjectId(userId) },
      { $pull: { items: { productId: productObjectId } } },
    );

    this.eventsGateway.emitProductUpdate();
    return this.cartModel
      .findOne({ userId: new Types.ObjectId(userId) })
      .populate('items.productId');
  }

  async clearCart(userId: string) {
    const cart = await this.cartModel.findOne({
      userId: new Types.ObjectId(userId),
    });
    if (!cart || !cart.items.length) return { success: true };

    // Hoàn trả toàn bộ kho cho các món trong giỏ
    for (const item of cart.items) {
      try {
        await this.productModel.updateOne(
          { _id: item.productId },
          { $inc: { stock: item.quantity } },
        );
      } catch (e) {
        this.logger.error(
          `Failed to restore stock for product ${item.productId}`,
          e,
        );
      }
    }

    cart.items = [];
    await cart.save();

    this.eventsGateway.emitProductUpdate();
    return { success: true };
  }

  // ============================
  // ✅ INVENTORY HELPERS (USER ORDER: trừ ngay khi đặt)
  // ============================

  /**
   * Trừ kho atomic: chỉ trừ nếu stock >= qty.
   * - Không đủ kho => throw ConflictException
   * - Product không tồn tại => throw NotFoundException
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
   * Nếu trừ kho bị fail giữa chừng, rollback lại những món đã trừ trước đó
   * (best-effort, không cần transaction vẫn an toàn cho đa số case)
   */
  private async rollbackStock(
    deducted: Array<{ productId: string; qty: number }>,
  ) {
    for (const d of deducted) {
      try {
        await this.productModel.updateOne(
          { _id: new Types.ObjectId(d.productId) },
          { $inc: { stock: d.qty } },
        );
      } catch (e) {
        // best-effort: log thôi
        // console.error("rollback stock failed", d, e);
      }
    }
  }

  async createOrder(userId: string, dto: CreateOrderDto) {
    // 🔧 fallback nếu cartId FE gửi lên không còn / sai
    let cart = await this.cartModel
      .findById(dto.cartId)
      .populate('items.productId');

    if (!cart) {
      // tìm cart hiện tại theo userId
      cart = await this.cartModel
        .findOne({ userId: new Types.ObjectId(userId) })
        .populate('items.productId');
    }

    if (!cart) {
      throw new BadRequestException('Cart not found');
    }

    if (
      !Array.isArray((cart as any).items) ||
      (cart as any).items.length === 0
    ) {
      throw new BadRequestException('Cart is empty');
    }

    // đảm bảo cartId dùng đúng _id của cart thực tế
    dto.cartId = cart._id.toString();

    const userObjectId = new Types.ObjectId(userId);
    const user = await this.userModel.findById(userObjectId);
    if (!user) throw new BadRequestException('User not found');

    const now = dayjs();
    const userCreated = dayjs((user as any).createdAt ?? new Date());

    // lịch sử đơn để kiểm tra đã dùng voucher hay chưa
    const userOrders = await this.orderModel
      .find({ userId: userObjectId })
      .select(['promotionId', 'createdAt'])
      .exec();

    // ============================
    // ✅ BUILD ITEMS + SUBTOTAL
    // ============================
    let subtotal = 0;

    // validate + map items (lấy product từ populate)
    const items = (cart as any).items.map((i: any) => {
      const product = i.productId as any;

      if (!product?._id) {
        throw new BadRequestException('Cart item product is invalid');
      }

      const qty = Number(i.quantity);
      if (!Number.isFinite(qty) || qty <= 0) {
        throw new BadRequestException('Quantity không hợp lệ');
      }

      const total = Number(product.price) * qty;
      subtotal += total;

      return {
        productId: product._id,
        name: product.name,
        quantity: qty,
        price: Number(product.price),
        total,
      };
    });

    // ============================
    // ✅ APPLY PROMOTION (giữ nguyên logic bạn)
    // ============================
    let discountAmount = 0;
    let promotionId: Types.ObjectId | null = null;

    if (dto.promotionCode) {
      const promotion = await this.promotionModel.findOne({
        code: dto.promotionCode,
        active: true,
      });

      if (!promotion) {
        throw new BadRequestException('Promotion not valid or already used');
      }

      const code = promotion.code;
      const isNewMember = code === this.NEW_MEMBER_CODE;
      const isFirstOrder = code === this.FIRST_ORDER_CODE;
      const isWeekly = code === this.WEEKLY_VOUCHER_CODE;

      let skipDecrementQuantity = false;

      // ========= RULE THEO TÀI KHOẢN =========
      if (isNewMember) {
        const expiresAt = userCreated.add(30, 'day');
        if (now.isAfter(expiresAt)) {
          throw new BadRequestException(
            'Voucher thành viên mới đã hết hạn với tài khoản này',
          );
        }

        const used = userOrders.some(
          (o) =>
            (o as any).promotionId &&
            (o as any).promotionId.toString() === promotion._id.toString(),
        );
        if (used) {
          throw new BadRequestException(
            'Voucher thành viên mới chỉ dùng 1 lần cho mỗi tài khoản',
          );
        }

        skipDecrementQuantity = true;
      } else if (isFirstOrder) {
        const expiresAt = userCreated.add(30, 'day');
        if (now.isAfter(expiresAt)) {
          throw new BadRequestException(
            'Voucher đơn hàng đầu tiên đã hết hạn với tài khoản này',
          );
        }

        const totalOrders = userOrders.length;
        if (totalOrders > 0) {
          throw new BadRequestException(
            'Voucher này chỉ áp dụng cho đơn hàng đầu tiên',
          );
        }

        skipDecrementQuantity = true;
      } else if (isWeekly) {
        const base = userCreated;
        const diffDays = now.diff(base, 'day');
        if (diffDays < 0) {
          throw new BadRequestException('Tài khoản không hợp lệ');
        }

        const currentWeekIndex = Math.floor(diffDays / 7);
        const periodStart = base
          .add(currentWeekIndex * 7, 'day')
          .startOf('day');
        const periodEnd = periodStart.add(7, 'day');

        const usedThisWeek = userOrders.some((o) => {
          if (
            !(o as any).promotionId ||
            (o as any).promotionId.toString() !== promotion._id.toString()
          ) {
            return false;
          }
          const created = dayjs((o as any).createdAt);
          return (
            (created.isAfter(periodStart) ||
              created.isSame(periodStart, 'second')) &&
            created.isBefore(periodEnd)
          );
        });

        if (usedThisWeek) {
          throw new BadRequestException(
            'Mỗi tuần chỉ dùng được 1 lần voucher này cho tài khoản của bạn',
          );
        }

        skipDecrementQuantity = true;
      }

      // ========= TÍNH DISCOUNT =========
      if (promotion.discountType === 'percent') {
        discountAmount = (subtotal * promotion.discountValue) / 100;
      } else {
        discountAmount = promotion.discountValue;
      }

      // ========= TRỪ SỐ LƯỢNG CHO VOUCHER THƯỜNG =========
      if (!skipDecrementQuantity) {
        promotion.quantity = promotion.quantity - 1;
        if (promotion.quantity <= 0) {
          promotion.active = false;
        }
        await promotion.save();
      }

      promotionId = new Types.ObjectId(`${promotion._id}`);
    }

    const total = subtotal - discountAmount;

    try {
      // Lưu ý: Tồn kho đã được trừ (reserve) từ lúc khách thêm vào giỏ hàng
      // nên ở đây không cần gọi decreaseStockAtomic nữa.

      // ============================
      // ✅ TẠO ORDER
      // ============================
      const paymentCode = `ORDER_${new Types.ObjectId().toString().substring(18).toUpperCase()}`;

      const order = await this.orderModel.create({
        userId: new Types.ObjectId(userId),
        items,
        subtotal,
        discountAmount,
        total,
        status: 'pending',
        promotionId,
        address: dto.address,
        phone: dto.phone,
        note: dto.note,
        paymentMethod: dto.paymentMethod || 'COD',
        paymentCode,
      });

      // xoá cart sau khi tạo order thành công
      await this.cartModel.findByIdAndDelete(dto.cartId);

      // ✅ Emit real-time event cho admin dashboard
      const populatedOrder = await this.orderModel
        .findById(order._id)
        .populate('items.productId');
      this.eventsGateway.emitNewOrder(populatedOrder);

      return populatedOrder;
    } catch (err) {
      throw err;
    }
  }

  /**
   * ✅ FIX LOGIC FILTER:
   * - "completed" luôn là "đã thanh toán"
   * - Tab "đã thanh toán" nên gồm: paid + shipping + completed
   */
  async getOrders(userId: string, query: any) {
    const filter: any = { userId: new Types.ObjectId(userId) };

    if (query?.status) {
      const status = String(query.status);

      if (status === 'paid') {
        filter.status = {
          $in: [
            'paid',
            'shipping',
            'completed',
            'PAID',
            'SHIPPING',
            'COMPLETED',
          ],
        };
      } else {
        filter.status = { $regex: new RegExp(`^${status}$`, 'i') };
      }
    }

    return this.orderModel
      .find(filter)
      .sort({ createdAt: -1 })
      .populate('items.productId');
  }

  async getOrder(userId: string, orderId: string) {
    const order = await this.orderModel
      .findOne({
        _id: new Types.ObjectId(orderId),
        userId: new Types.ObjectId(userId),
      })
      .populate('items.productId');
    if (!order) throw new BadRequestException('Order not found');
    return order;
  }

  async getOrderStatus(userId: string, orderId: string) {
    const order = await this.orderModel.findOne({
      _id: new Types.ObjectId(orderId),
      userId: new Types.ObjectId(userId),
    });
    if (!order) throw new BadRequestException('Order not found');
    return { orderId: order._id, status: order.status };
  }

  async cancelOrder(userId: string, orderId: string) {
    const order = await this.orderModel.findOne({
      _id: new Types.ObjectId(orderId),
      userId: new Types.ObjectId(userId),
    });

    if (!order) {
      throw new NotFoundException('Order not found or you are not the owner');
    }

    const status = String(order.status).toLowerCase();
    if (status !== 'pending') {
      throw new BadRequestException(
        'Chỉ có thể huỷ đơn hàng đang ở trạng thái Đang chờ',
      );
    }

    // Hoàn trả tồn kho
    for (const item of order.items) {
      if (item.productId) {
        await this.productModel.findByIdAndUpdate(item.productId, {
          $inc: { stock: item.quantity },
        });
      }
    }

    order.status = 'cancelled';
    await order.save();

    // Thông báo real-time
    this.eventsGateway.emitProductUpdate();

    return order;
  }

  async getPromotions(userId: string) {
    const user = await this.userModel.findById(userId).exec();
    if (!user) throw new NotFoundException('User not found');

    const now = dayjs();
    const userCreated = dayjs((user as any).createdAt ?? new Date());
    const userObjectId = new Types.ObjectId(userId);

    const userOrders = await this.orderModel
      .find({ userId: userObjectId })
      .select(['promotionId', 'createdAt'])
      .exec();

    const promotions = await this.promotionModel
      .find({})
      .sort({ createdAt: -1 })
      .exec();

    const result = promotions.filter((p) => {
      const code = p.code;
      const isNewMember = code === this.NEW_MEMBER_CODE;
      const isFirstOrder = code === this.FIRST_ORDER_CODE;
      const isWeekly = code === this.WEEKLY_VOUCHER_CODE;

      if (!isNewMember && !isFirstOrder && !isWeekly) {
        return true;
      }

      if (isNewMember) {
        const expiresAt = userCreated.add(30, 'day');
        if (now.isAfter(expiresAt)) return false;

        const used = userOrders.some(
          (o) =>
            (o as any).promotionId &&
            (o as any).promotionId.toString() === p._id.toString(),
        );
        if (used) return false;

        return true;
      }

      if (isFirstOrder) {
        const expiresAt = userCreated.add(30, 'day');
        if (now.isAfter(expiresAt)) return false;

        const totalOrders = userOrders.length;
        if (totalOrders > 0) return false;

        return true;
      }

      if (isWeekly) {
        const base = userCreated;
        const diffDays = now.diff(base, 'day');
        if (diffDays < 0) return false;

        const currentWeekIndex = Math.floor(diffDays / 7);
        const periodStart = base
          .add(currentWeekIndex * 7, 'day')
          .startOf('day');
        const periodEnd = periodStart.add(7, 'day');

        const usedThisWeek = userOrders.some((o) => {
          if (
            !(o as any).promotionId ||
            (o as any).promotionId.toString() !== p._id.toString()
          ) {
            return false;
          }
          const created = dayjs((o as any).createdAt);
          return (
            (created.isAfter(periodStart) ||
              created.isSame(periodStart, 'second')) &&
            created.isBefore(periodEnd)
          );
        });

        if (usedThisWeek) return false;

        return true;
      }

      return true;
    });

    const mapped = result.map((p) => {
      const obj: any = p.toObject();
      const code = p.code;

      const isNewMember = code === this.NEW_MEMBER_CODE;
      const isFirstOrder = code === this.FIRST_ORDER_CODE;
      const isWeekly = code === this.WEEKLY_VOUCHER_CODE;

      if (isNewMember || isFirstOrder) {
        obj.startAt = userCreated.toDate();
        obj.endAt = userCreated.add(30, 'day').toDate();
      } else if (isWeekly) {
        const base = userCreated;
        const diffDays = now.diff(base, 'day');
        if (diffDays >= 0) {
          const currentWeekIndex = Math.floor(diffDays / 7);
          const periodStart = base
            .add(currentWeekIndex * 7, 'day')
            .startOf('day');
          const periodEnd = periodStart.add(7, 'day');
          obj.startAt = periodStart.toDate();
          obj.endAt = periodEnd.toDate();
        }
      }

      return obj;
    });

    return mapped;
  }
}
