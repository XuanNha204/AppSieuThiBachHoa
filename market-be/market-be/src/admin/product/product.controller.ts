import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  BadRequestException,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ProductService } from './product.service';
import { CreateProductDto, UpdateProductDto } from './dto/product.dto';
import { ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';
import { AdminRolesGuard } from 'src/auth/admin-roles.guard';
import { PaginationQueryDto } from 'src/config/dto/pagination';

@ApiBearerAuth()
@UseGuards(JwtAuthGuard, AdminRolesGuard)
@Controller('admin/products')
export class ProductController {
  constructor(private readonly service: ProductService) {}

  @Post()
  create(@Body() dto: CreateProductDto) {
    return this.service.create(dto);
  }

  @Post('upload')
  @UseInterceptors(FileInterceptor('file'))
  uploadExcel(@UploadedFile() file: Express.Multer.File) {
    return this.service.importExcel(file);
  }

  @Get()
  findAll(@Query() query: PaginationQueryDto) {
    return this.service.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() dto: UpdateProductDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  delete(@Param('id') id: string) {
    return this.service.delete(id);
  }

  @Delete()
  deleteAll() {
    return this.service.deleteAll();
  }

  // ===============================
  // ✅ QUẢN LÝ TỒN KHO
  // ===============================

  // Set tồn kho thành 1 số cụ thể
  // Body: { "stock": 120 }
  @Patch(':id/stock')
  async setStock(@Param('id') id: string, @Body() body: any) {
    const stock = Number(body?.stock);
    if (!Number.isFinite(stock) || stock < 0) {
      throw new BadRequestException('stock phải là số >= 0');
    }
    return this.service.setStock(id, stock);
  }

  // Cộng / trừ tồn kho theo delta
  // Body: { "delta": 50 } => +50
  // Body: { "delta": -10 } => -10 (nếu không đủ sẽ báo lỗi)
  @Patch(':id/stock-adjust')
  async adjustStock(@Param('id') id: string, @Body() body: any) {
    const delta = Number(body?.delta);
    if (!Number.isFinite(delta) || delta === 0) {
      throw new BadRequestException('delta phải là số (khác 0)');
    }
    return this.service.adjustStock(id, delta);
  }
}
