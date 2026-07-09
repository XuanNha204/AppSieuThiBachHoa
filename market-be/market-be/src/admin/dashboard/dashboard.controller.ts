/**
 * Dashboard Controller
 *
 * Exposes dashboard aggregation endpoints.
 * Frontend chỉ cần gọi /admin/dashboard-summary và render response.
 */

import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { DashboardService } from './dashboard.service';

@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('admin')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  /**
   * GET /admin/dashboard-summary
   * Returns the full dashboard summary (revenue, orders, users, products, charts).
   */
  @Get('dashboard-summary')
  getSummary() {
    return this.dashboardService.getDashboardSummary();
  }
}
