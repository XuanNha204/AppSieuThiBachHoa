import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { FavoritesService } from './favorites.service';

@Controller('favorites')
@UseGuards(JwtAuthGuard)
export class FavoritesController {
  constructor(private readonly service: FavoritesService) {}

  private getUserId(req: any): string {
    return String(req.user?._id ?? req.user?.id ?? req.user?.userId ?? '');
  }

  @Get()
  async getMyFavorites(@Request() req: any) {
    return this.service.getMyFavorites(this.getUserId(req));
  }

  @Get('recommendations')
  async getRecommendations(
    @Request() req: any,
    @Query('limit') limit?: string,
  ) {
    return this.service.getRecommendations(
      this.getUserId(req),
      Number(limit) || 100,
    );
  }

  @Post(':productId')
  async addFavorite(
    @Request() req: any,
    @Param('productId') productId: string,
  ) {
    return this.service.addFavorite(this.getUserId(req), productId);
  }

  @Delete(':productId')
  async removeFavorite(
    @Request() req: any,
    @Param('productId') productId: string,
  ) {
    return this.service.removeFavorite(this.getUserId(req), productId);
  }

  @Post(':productId/toggle')
  async toggleFavorite(
    @Request() req: any,
    @Param('productId') productId: string,
  ) {
    return this.service.toggleFavorite(this.getUserId(req), productId);
  }
}
