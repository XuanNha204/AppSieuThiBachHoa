import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { PromotionService } from 'src/admin/promotion/promotion.service';

@ApiBearerAuth()
@ApiTags('User Promotions')
@UseGuards(JwtAuthGuard)
@Controller('users/promotions')
export class UserPromotionController {
  constructor(private readonly promotionService: PromotionService) {}

  /**
   * GET /users/promotions
   * → Trả về tất cả promotions cho app mobile.
   * App tự lọc active / expired ở phía client.
   */
  @Get()
  async findAllForUser() {
    const promotions = await this.promotionService.findAllForUser();
    return {
      success: true,
      data: promotions,
    };
  }
}
