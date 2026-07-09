import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ConfigService } from '@nestjs/config';
import { Model, Types } from 'mongoose';
import { createHmac } from 'crypto';
import { Order, OrderDocument, OrderPayment } from '../schemas/order.schema';
import { EventsGateway } from '../events/events.gateway';

@Injectable()
export class PaymentService {
  private readonly BANK_ID: string;
  private readonly ACCOUNT_NO: string;
  private readonly ACCOUNT_NAME: string;
  private readonly logger = new Logger(PaymentService.name);

  constructor(
    @InjectModel(Order.name) private orderModel: Model<OrderDocument>,
    private readonly eventsGateway: EventsGateway,
    private readonly configService: ConfigService,
  ) {
    this.BANK_ID = this.configService.get<string>('SEPAY_BANK_ID', 'mb');
    this.ACCOUNT_NO = this.configService.get<string>(
      'SEPAY_ACCOUNT_NO',
      'YOUR_ACCOUNT_NO',
    );
    this.ACCOUNT_NAME = this.configService.get<string>(
      'SEPAY_ACCOUNT_NAME',
      'YOUR_ACCOUNT_NAME',
    );
  }

  async generateVietQR(orderId: string): Promise<string> {
    if (!Types.ObjectId.isValid(orderId)) {
      throw new NotFoundException('ID đơn hàng không hợp lệ');
    }

    const order = await this.orderModel.findById(orderId);
    if (!order) {
      throw new NotFoundException('Không tìm thấy đơn hàng');
    }

    if (!order.paymentCode) {
      order.paymentCode = `ORDER_${order._id.toString().substring(18).toUpperCase()}`;
      await order.save();
    }

    // ✅ Kiểm tra cache QR URL - không tạo lại nếu đã có
    // QR chỉ cần tạo lại khi total thay đổi
    const cachedQrUrl = (order as any).cachedQrUrl;
    const cachedAmount = (order as any).cachedQrAmount;

    if (cachedQrUrl && cachedAmount === order.total) {
      this.logger.log(`[QR] Using cached URL for order ${orderId}`);
      return cachedQrUrl;
    }

    const amount = order.total;
    const addInfo = encodeURIComponent(order.paymentCode);
    const accountName = encodeURIComponent(this.ACCOUNT_NAME);

    // Sử dụng API của vietqr.io
    const qrUrl = `https://img.vietqr.io/image/${this.BANK_ID}-${this.ACCOUNT_NO}-compact2.png?amount=${amount}&addInfo=${addInfo}&accountName=${accountName}`;

    // ✅ Cache lại QR URL để lần sau không cần tạo lại
    (order as any).cachedQrUrl = qrUrl;
    (order as any).cachedQrAmount = order.total;
    await order.save();

    this.logger.log(`[QR] Generated new URL for order ${orderId}`);
    return qrUrl;
  }

  async processMockWebhook(paymentCode?: string, orderId?: string) {
    let order: OrderDocument | null = null;

    if (paymentCode) {
      order = await this.orderModel.findOne({ paymentCode });
    } else if (orderId && Types.ObjectId.isValid(orderId)) {
      order = await this.orderModel.findById(orderId);
    }

    if (!order) {
      throw new NotFoundException(
        'Không tìm thấy đơn hàng tương ứng với thông tin thanh toán',
      );
    }

    // Cập nhật trạng thái đơn hàng thành 'paid'
    order.status = 'paid';
    await order.save();

    return {
      orderId: order._id,
      status: order.status,
      paymentCode: order.paymentCode,
    };
  }

  /**
   * Verify HMAC SHA256 signature from Sepay webhook.
   * Signature = HMAC-SHA256(secret, id + content + transferAmount)
   */
  verifySepaySignature(
    id: string,
    content: string,
    transferAmount: number,
    signature: string,
  ): boolean {
    const secret = this.configService.get<string>('SEPAY_SECRET');
    if (!secret) {
      this.logger.warn(
        'SEPAY_SECRET not configured — skipping signature verification',
      );
      return true; // skip trong dev
    }

    const payload = `${id}${content}${transferAmount}`;
    const expectedSignature = createHmac('sha256', secret)
      .update(payload)
      .digest('hex');

    return expectedSignature === signature;
  }

  /**
   * Handle Sepay bank transfer webhook.
   * 1. Find order by paymentCode (extracted from transfer content)
   * 2. Validate amount
   * 3. Update order to paid
   * 4. Emit real-time event
   */
  async handleSepayWebhook(payload: {
    id: string;
    content: string;
    transferAmount: number;
  }): Promise<{ order: OrderDocument; alreadyProcessed: boolean }> {
    const { id: sepayTransactionId, content, transferAmount } = payload;
    const isDev = process.env.NODE_ENV !== 'production';

    this.logger.log(
      `[Sepay Webhook] Received — txId=${sepayTransactionId}, ` +
        `content="${content}", amount=${transferAmount}`,
    );

    // 1) Tìm đơn hàng qua paymentCode trong nội dung chuyển khoản
    // Content format: "127974689558-ORDER7EB8E6-CHUYEN TIEN-OQCH000B4PT4-MOMO..."
    // Cần extract payment code từ content
    const paymentCode = this.extractPaymentCode(content);

    if (!paymentCode) {
      this.logger.warn(
        `[Sepay Webhook] Could not extract payment code from content="${content}"`,
      );
      throw new NotFoundException(
        `Không tìm thấy mã thanh toán trong nội dung chuyển khoản: ${content}`,
      );
    }

    // Tìm order với paymentCode đã extract
    // Thử cả 2 format: ORDER_XXX và ORDERXXX (để tương thích)
    let order = await this.orderModel.findOne({ paymentCode });

    if (!order) {
      // Thử với format không có dấu gạch dưới
      const paymentCodeNoUnderscore = paymentCode.replace(/^ORDER_/, 'ORDER');
      order = await this.orderModel.findOne({
        paymentCode: paymentCodeNoUnderscore,
      });
    }

    if (!order) {
      // Thử tìm với pattern ORDER_XXX (thêm dấu gạch dưới nếu thiếu)
      const paymentCodeWithUnderscore = paymentCode.replace(
        /^ORDER(?!_)/,
        'ORDER_',
      );
      order = await this.orderModel.findOne({
        paymentCode: paymentCodeWithUnderscore,
      });
    }

    if (!order) {
      this.logger.warn(
        `[Sepay Webhook] Order not found — paymentCode="${paymentCode}"`,
      );
      throw new NotFoundException(
        `Không tìm thấy đơn hàng với mã thanh toán: ${paymentCode}`,
      );
    }

    this.logger.log(
      `[Sepay Webhook] Order found — orderId=${order._id}, ` +
        `expected=${order.total}, received=${transferAmount}`,
    );

    // 2) Kiểm tra đơn đã được thanh toán chưa (idempotency)
    if (order.payment?.status === 'paid' && order.sepayTransactionId) {
      this.logger.log(
        `[Sepay Webhook] Order ${order._id} already paid — skipping duplicate`,
      );
      return { order, alreadyProcessed: true };
    }

    // 3) Validate số tiền (trong dev mode thì warn thôi, không throw)
    if (transferAmount !== order.total) {
      if (isDev) {
        this.logger.warn(
          `[Sepay Webhook] DEV MODE: Amount mismatch — expected=${order.total}, ` +
            `received=${transferAmount}. Proceeding anyway for testing.`,
        );
      } else {
        this.logger.warn(
          `[Sepay Webhook] Amount mismatch — expected=${order.total}, ` +
            `received=${transferAmount}`,
        );
        throw new BadRequestException(
          `Số tiền không khớp: mong đợi ${order.total}, nhận được ${transferAmount}`,
        );
      }
    }

    // 4) Cập nhật trạng thái
    order.status = 'paid';
    order.sepayTransactionId = sepayTransactionId;
    if (!order.payment) {
      order.payment = {} as OrderPayment;
    }
    order.payment.status = 'paid';
    order.payment.method = 'BANK_TRANSFER';
    order.payment.paidAt = new Date();

    await order.save();

    this.logger.log(`[Sepay Webhook] Order ${order._id} marked as PAID`);

    // 5) Emit real-time event
    this.logger.log(`[Sepay Webhook] Emitting order_paid for order ${order._id} (status=${order.status} paymentStatus=${order.payment?.status})`);
    this.eventsGateway.emitOrderPaid(order);

    return { order, alreadyProcessed: false };
  }

  /**
   * Extract payment code from Sepay transfer content.
   * Content format: "127974689558-ORDER7EB8E6-CHUYEN TIEN-OQCH000B4PT4-MOMO..."
   * or "ORDER_7EB8E6" or "CHUYEN TIEN ORDER_7EB8E6"
   */
  private extractPaymentCode(content: string): string | null {
    if (!content) return null;

    // Pattern 1: ORDER_XXXX (with underscore)
    const withUnderscore = content.match(/ORDER_[A-Z0-9]+/i);
    if (withUnderscore) {
      return withUnderscore[0].toUpperCase();
    }

    // Pattern 2: ORDERXXXX (without underscore, 4+ chars after)
    const withoutUnderscore = content.match(/ORDER[A-Z0-9]{4,}/i);
    if (withoutUnderscore) {
      return withoutUnderscore[0].toUpperCase();
    }

    return null;
  }
}
