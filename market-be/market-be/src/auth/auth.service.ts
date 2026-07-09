// src/auth/auth.service.ts
import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService as NestJwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import * as nodemailer from 'nodemailer';

import { UpdateProfileDto } from 'src/users/dto/update-profile.dto';
import { UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import { SignUpDto } from './dto/sign-up.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: NestJwtService,
  ) {}

  // ✅ Dùng cho local strategy
  async validateUser(email: string, password: string): Promise<any> {
    const user = await this.usersService.findByEmail(email);
    if (user && (await bcrypt.compare(password, user.password))) {
      const { password: _pw, ...result } = user;
      void _pw; // satisfies eslint
      return result;
    }
    return null;
  }

  // ✅ Đăng ký
  async signUp(signUpDto: SignUpDto) {
    const existedUser = await this.usersService.findByEmail(signUpDto.email);
    if (existedUser) {
      throw new BadRequestException('Tài khoản đã tồn tại');
    }

    const password = await bcrypt.hash(signUpDto.password, 10);
    const user = await this.usersService.create({ ...signUpDto, password });

    const token = this.jwtService.sign({
      sub: user._id,
      email: user.email,
      role: user.role,
    });

    return { user, accessToken: token };
  }

  // ✅ Đăng nhập
  async login(loginDto: LoginDto) {
    console.log(
      '[AuthService] Login attempt - email:',
      loginDto.email,
      'password length:',
      loginDto.password?.length,
    );

    const user = await this.usersService.findByEmail(loginDto.email);
    console.log(
      '[AuthService] User found:',
      user ? `Yes (${user.email})` : 'No',
    );

    if (!user) {
      console.log('[AuthService] Login failed: User not found');
      throw new UnauthorizedException('Sai email hoặc mật khẩu');
    }

    const isPasswordValid = await bcrypt.compare(
      loginDto.password,
      user.password,
    );
    console.log('[AuthService] Password valid:', isPasswordValid);

    if (!isPasswordValid) {
      console.log('[AuthService] Login failed: Invalid password');
      throw new UnauthorizedException('Sai email hoặc mật khẩu');
    }

    const token = this.jwtService.sign({
      sub: user._id,
      email: user.email,
      role: user.role,
    });

    return { user, accessToken: token };
  }

  // ✅ Helper lấy userId từ payload JWT
  private getUserIdFromPayload(payload: any): string {
    return payload?._id || payload?.sub || payload?.userId;
  }

  // ✅ Lấy thông tin profile
  async getProfile(userPayload: any): Promise<any> {
    const userId = this.getUserIdFromPayload(userPayload);
    return this.usersService.findById(userId);
  }

  // ✅ Cập nhật profile
  async updateProfile(
    userPayload: any,
    updateData: UpdateProfileDto,
  ): Promise<any> {
    const userId = this.getUserIdFromPayload(userPayload);
    return this.usersService.updateProfile(userId, updateData);
  }

  // ✅ Đổi mật khẩu (người dùng đang đăng nhập)
  async changePassword(
    userPayload: any,
    oldPassword: string,
    newPassword: string,
  ): Promise<{ message: string }> {
    if (newPassword.length < 8) {
      throw new BadRequestException('Mật khẩu mới phải có ít nhất 8 ký tự');
    }

    const userId = this.getUserIdFromPayload(userPayload);
    const currentUser = await this.usersService.findById(userId);
    if (!currentUser) {
      throw new UnauthorizedException('Không tìm thấy người dùng');
    }

    const isMatch = await bcrypt.compare(oldPassword, currentUser.password);
    if (!isMatch) {
      throw new BadRequestException('Mật khẩu hiện tại không đúng');
    }

    const hashed = await bcrypt.hash(newPassword, 10);
    currentUser.password = hashed;

    if (typeof (currentUser as any).save === 'function') {
      await (currentUser as any).save();
    }

    return { message: 'Đổi mật khẩu thành công' };
  }

  // ✅ QUÊN MẬT KHẨU – LẤY EMAIL TỪ DATABASE, GỬI MẬT KHẨU MỚI
  async forgotPassword(emailInput: string) {
    try {
      const user = await this.usersService.findByEmail(emailInput);
      if (!user) {
        throw new BadRequestException('Email không tồn tại trong hệ thống');
      }

      const newPassword = this.generateRandomPassword();
      const hashed = await bcrypt.hash(newPassword, 10);

      user.password = hashed;
      if (typeof (user as any).save === 'function') {
        await (user as any).save();
      }

      await this.sendPasswordEmail(user.email, newPassword);

      return {
        success: true,
        message: 'Mật khẩu mới đã được gửi về email của bạn',
      };
    } catch (error: any) {
      console.error('FORGOT PASSWORD ERROR:', error);
      throw new BadRequestException(
        error?.message || 'Không thể gửi email, vui lòng thử lại sau',
      );
    }
  }

  // ✅ Sinh mật khẩu ngẫu nhiên
  private generateRandomPassword(): string {
    const chars =
      'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789@#$!';
    return Array.from({ length: 10 })
      .map(() => chars[Math.floor(Math.random() * chars.length)])
      .join('');
  }

  // ✅ Gửi email bằng Gmail – dùng mail hệ thống để GỬI
  private async sendPasswordEmail(email: string, password: string) {
    const mailUser = process.env.MAIL_USER;
    const mailPass = process.env.MAIL_PASS;

    if (!mailUser || !mailPass) {
      throw new Error(
        'Server chưa cấu hình MAIL_USER / MAIL_PASS để gửi email',
      );
    }

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: mailUser,
        pass: mailPass,
      },
    });

    await transporter.sendMail({
      from: `"Chợ nhà mình" <${mailUser}>`,
      to: email,
      subject: 'Chợ nhà mình - Mật khẩu mới',
      html: `
        <h3>Xin chào,</h3>
        <p>Hệ thống <b>Chợ nhà mình</b> đã tạo mật khẩu mới cho tài khoản của bạn:</p>
        <h2 style="color:#e53935">${password}</h2>
        <p>Vui lòng đăng nhập và đổi lại mật khẩu ngay sau khi đăng nhập.</p>
        <br/>
        <p>Trân trọng,<br/><b>Đội ngũ Chợ nhà mình</b></p>
      `,
    });
  }
}
