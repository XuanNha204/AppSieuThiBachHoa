import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { PromotionService } from './promotion.service';
import { CreatePromotionDto, UpdatePromotionDto } from './dto/promotion.dto';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { AdminRolesGuard } from 'src/auth/admin-roles.guard';
import { PaginationQueryDto } from 'src/config/dto/pagination';

@ApiBearerAuth()
@ApiTags('Admin Promotions')
@UseGuards(JwtAuthGuard, AdminRolesGuard)
@Controller('admin/promotions')
export class PromotionController {
  constructor(private readonly service: PromotionService) {}

  // Tạo mới promotion
  @Post()
  create(@Body() dto: CreatePromotionDto) {
    return this.service.create(dto);
  }

  // Danh sách promotion (cho admin, có phân trang + search theo code)
  @Get()
  findAll(@Query() query: PaginationQueryDto) {
    return this.service.findAll(query);
  }

  // Lấy chi tiết 1 promotion
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  // Cập nhật promotion
  @Put(':id')
  update(@Param('id') id: string, @Body() dto: UpdatePromotionDto) {
    return this.service.update(id, dto);
  }

  // Xoá promotion
  @Delete(':id')
  delete(@Param('id') id: string) {
    return this.service.delete(id);
  }
}
