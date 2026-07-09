import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  UseGuards,
  Request,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { FavoritesService } from './favorites.service';

@Controller('favorites')
@UseGuards(JwtAuthGuard)
export class FavoritesController {
  constructor(private readonly service: FavoritesService) {}

  @Get()
  async getMyFavorites(@Request() req: any) {
    return this.service.getMyFavorites(req.user.userId);
  }

  @Post(':productId')
  async addFavorite(
    @Request() req: any,
    @Param('productId') productId: string,
  ) {
    return this.service.addFavorite(req.user.userId, productId);
  }

  @Delete(':productId')
  async removeFavorite(
    @Request() req: any,
    @Param('productId') productId: string,
  ) {
    return this.service.removeFavorite(req.user.userId, productId);
  }

  @Post(':productId/toggle')
  async toggleFavorite(
    @Request() req: any,
    @Param('productId') productId: string,
  ) {
    return this.service.toggleFavorite(req.user.userId, productId);
  }
}
