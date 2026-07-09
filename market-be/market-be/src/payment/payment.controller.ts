import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  NotFoundException,
} from '@nestjs/common';
import { PaymentService } from './payment.service';

@Controller('payment')
export class PaymentController {
  constructor(private readonly paymentService: PaymentService) {}

  @Get('qr/:orderId')
  async getPaymentQR(@Param('orderId') orderId: string) {
    const qrUrl = await this.paymentService.generateVietQR(orderId);
    return { qrUrl };
  }

  @Post('sandbox-webhook')
  async handleSandboxWebhook(
    @Body() body: { paymentCode?: string; orderId?: string },
  ) {
    if (!body.paymentCode && !body.orderId) {
      throw new NotFoundException('Thiếu paymentCode hoặc orderId');
    }
    const result = await this.paymentService.processMockWebhook(
      body.paymentCode,
      body.orderId,
    );
    return {
      success: true,
      message: 'Đã cập nhật trạng thái thanh toán',
      data: result,
    };
  }
}
