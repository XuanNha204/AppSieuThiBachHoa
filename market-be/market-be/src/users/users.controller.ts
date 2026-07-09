import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  AddCartDto,
  CreateOrderDto,
  UpdateCartDto,
  UpdateProfileDto,
} from './dto/update-profile.dto';
import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  // helper: lấy userId từ req.user (ưu tiên _id)
  private getUserId(req: any): string {
    return req.user?._id ?? req.user?.id;
  }

  // Get user profile
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Get('profile')
  async getProfile(@Req() req) {
    const userId = this.getUserId(req);
    console.log('getProfile userId =', userId);
    return this.usersService.getProfile(userId);
  }

  // Update user profile
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Put('profile')
  async updateProfile(@Req() req, @Body() updateProfileDto: UpdateProfileDto) {
    const userId = this.getUserId(req);
    return this.usersService.updateProfile(userId, updateProfileDto);
  }

  @Get('products')
  findProducts(@Query() query) {
    return this.usersService.findProducts(query);
  }

  @Get('products/:id')
  findProduct(@Param('id') id: string) {
    return this.usersService.findProduct(id);
  }

  @UseGuards(JwtAuthGuard)
  @Post('cart')
  addToCart(@Req() req, @Body() dto: AddCartDto) {
    const userId = this.getUserId(req);
    return this.usersService.addToCart(userId, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Get('cart')
  getCart(@Req() req) {
    const userId = this.getUserId(req);
    return this.usersService.getCart(userId);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('cart')
  updateCart(@Req() req, @Body() body: UpdateCartDto) {
    const userId = this.getUserId(req);
    return this.usersService.updateCart(userId, body.productId, body.quantity);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('cart/:productId')
  removeCart(@Req() req, @Param('productId') productId: string) {
    const userId = this.getUserId(req);
    return this.usersService.removeCart(userId, productId);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('cart')
  clearCart(@Req() req) {
    const userId = this.getUserId(req);
    return this.usersService.clearCart(userId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('orders')
  createOrder(@Req() req, @Body() dto: CreateOrderDto) {
    const userId = this.getUserId(req);
    return this.usersService.createOrder(userId, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Get('orders')
  getOrders(@Req() req, @Query() query) {
    const userId = this.getUserId(req);
    return this.usersService.getOrders(userId, query);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('orders/:id/cancel')
  cancelOrder(@Req() req, @Param('id') id: string) {
    const userId = this.getUserId(req);
    console.log('Cancelling order:', id, 'for user:', userId);
    return this.usersService.cancelOrder(userId, id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('orders/:id')
  getOrder(@Req() req, @Param('id') id: string) {
    const userId = this.getUserId(req);
    return this.usersService.getOrder(userId, id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('orders/:id/status')
  getOrderStatus(@Req() req, @Param('id') id: string) {
    const userId = this.getUserId(req);
    return this.usersService.getOrderStatus(userId, id);
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Get('promotions')
  getPromotions(@Req() req) {
    const userId = this.getUserId(req);
    // truyền userId vào để tính voucher theo tài khoản
    return this.usersService.getPromotions(userId);
  }
}
