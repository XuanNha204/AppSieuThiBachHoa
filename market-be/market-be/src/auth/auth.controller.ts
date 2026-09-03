// src/auth/auth.controller.ts
import {
  Body,
  Controller,
  Get,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import * as dotenv from 'dotenv';

import { AuthService } from './auth.service';
import { SignUpDto } from './dto/sign-up.dto';
import { LoginDto } from './dto/login.dto';
import { SocialAuthDto } from './dto/social-auth.dto';
import { JwtAuthGuard } from './jwt-auth.guard';
import { UpdateProfileDto } from 'src/users/dto/update-profile.dto';

dotenv.config();

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('local/signup')
  async signUp(@Body() signUpDto: SignUpDto) {
    return this.authService.signUp(signUpDto);
  }

  @Post('local/login')
  async login(@Body() loginDto: LoginDto) {
    return this.authService.login(loginDto);
  }

  @Post('social')
  async socialAuth(@Body() socialAuthDto: SocialAuthDto) {
    return this.authService.socialAuth(socialAuthDto);
  }

  // ✅ QUÊN MẬT KHẨU - random mật khẩu & gửi mail
  @Post('forgot-password')
  async forgotPassword(@Body() body: { email: string }) {
    return this.authService.forgotPassword(body.email);
  }

  // ✅ Lấy profile của user hiện tại
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Get('profile')
  async getProfile(@Req() req) {
    return this.authService.getProfile(req.user);
  }

  // ✅ Cập nhật profile (name, phone, avatar,…)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Put('profile')
  async updateProfile(@Req() req, @Body() updateData: UpdateProfileDto) {
    return this.authService.updateProfile(req.user, updateData);
  }

  // ✅ Đổi mật khẩu
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Post('change-password')
  async changePassword(
    @Req() req,
    @Body() body: { oldPassword: string; newPassword: string },
  ) {
    return this.authService.changePassword(
      req.user,
      body.oldPassword,
      body.newPassword,
    );
  }
}
