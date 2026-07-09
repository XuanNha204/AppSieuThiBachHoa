import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { InventoryTransactionService } from './inventory-transaction.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AdminRolesGuard } from '../auth/admin-roles.guard';

@Controller('inventory-transactions')
@UseGuards(JwtAuthGuard, AdminRolesGuard)
export class InventoryTransactionController {
  constructor(private readonly service: InventoryTransactionService) {}

  @Get()
  async getRecent(@Query('limit') limit?: string) {
    return this.service.getRecentTransactions(limit ? parseInt(limit, 10) : 200);
  }

  @Get('product/:productId')
  async getByProduct(@Param('productId') productId: string, @Query('limit') limit?: string) {
    return this.service.getProductHistory(productId, limit ? parseInt(limit, 10) : 100);
  }

  @Get('order/:orderId')
  async getByOrder(@Param('orderId') orderId: string) {
    return this.service.getTransactionsByOrder(orderId);
  }
}
