import {
  Controller,
  Post,
  Body,
  Headers,
  HttpCode,
  HttpStatus,
  Logger,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { PaymentService } from './payment.service';

@Controller('sepay')
export class SepayController {
  private readonly logger = new Logger(SepayController.name);

  constructor(private readonly paymentService: PaymentService) {}

  @Post('webhook')
  @HttpCode(HttpStatus.OK)
  @UsePipes(new ValidationPipe({ whitelist: false, transform: true }))
  async handleWebhook(@Body() body: any) {
    this.logger.log(
      `[Sepay] Webhook received — txId=${body.id || body.transactionId}, ` +
        `content="${body.content}", amount=${body.transferAmount}`,
    );

    // Skip signature verification for now (optional)
    const dto = {
      id: body.id || body.transactionId,
      content: body.content,
      transferAmount: Number(body.transferAmount || body.amount),
    };

    if (!dto.id || !dto.content || !dto.transferAmount) {
      this.logger.error('[Sepay] Invalid webhook payload', body);
      throw new Error('Dữ liệu webhook không hợp lệ');
    }

    // 2) Process webhook
    const { order, alreadyProcessed } =
      await this.paymentService.handleSepayWebhook(dto);

    if (alreadyProcessed) {
      return {
        success: true,
        message: 'Đơn hàng đã được xử lý trước đó',
        orderId: order._id,
        alreadyProcessed: true,
      };
    }

    return {
      success: true,
      message: 'Thanh toán thành công',
      orderId: order._id,
      status: order.status,
      alreadyProcessed: false,
    };
  }
}
