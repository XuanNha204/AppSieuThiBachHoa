// src/auth/auth.service.ts
import {
  BadRequestException,
  ConflictException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService as NestJwtService } from '@nestjs/jwt';
import axios from 'axios';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'crypto';
import { OAuth2Client } from 'google-auth-library';
import * as nodemailer from 'nodemailer';

import { UpdateProfileDto } from 'src/users/dto/update-profile.dto';
import { UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import { SignUpDto } from './dto/sign-up.dto';
import { SocialAuthDto, SocialProvider } from './dto/social-auth.dto';

type SocialIdentity = {
  provider: SocialProvider;
  providerId: string;
  email: string;
  name: string;
  avatar?: string;
};

@Injectable()
export class AuthService {
  private readonly googleClient = new OAuth2Client();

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
      throw new ConflictException('AUTH_EMAIL_ALREADY_EXISTS');
    }

    const password = await bcrypt.hash(signUpDto.password, 10);
    try {
      const user = await this.usersService.create({
        ...signUpDto,
        password,
        authProviders: ['local'],
      });
      return this.buildAuthResponse(user);
    } catch (error: any) {
      if (error?.code === 11000) {
        throw new ConflictException('AUTH_EMAIL_ALREADY_EXISTS');
      }
      throw error;
    }
  }

  // ✅ Đăng nhập
  async login(loginDto: LoginDto) {
    const user = await this.usersService.findByEmail(loginDto.email);

    if (!user) {
      throw new UnauthorizedException('AUTH_INVALID_CREDENTIALS');
    }

    const isPasswordValid = await bcrypt.compare(
      loginDto.password,
      user.password,
    );
    if (!isPasswordValid) {
      throw new UnauthorizedException('AUTH_INVALID_CREDENTIALS');
    }

    return this.buildAuthResponse(user);
  }

  async socialAuth(dto: SocialAuthDto) {
    const identity = await this.verifySocialIdentity(dto.provider, dto.token);
    const existingUser = await this.usersService.findByEmail(identity.email);

    if (dto.mode === 'register') {
      if (existingUser) {
        throw new ConflictException('AUTH_EMAIL_ALREADY_EXISTS');
      }

      const generatedPassword = randomBytes(32).toString('hex');
      const password = await bcrypt.hash(generatedPassword, 10);
      const providerIdField =
        identity.provider === 'google' ? 'googleId' : 'facebookId';

      try {
        const user = await this.usersService.create({
          name: identity.name,
          email: identity.email,
          phone: dto.phone,
          password,
          avatar: identity.avatar,
          role: 'user',
          authProviders: [identity.provider],
          [providerIdField]: identity.providerId,
        });
        return this.buildAuthResponse(user);
      } catch (error: any) {
        if (error?.code === 11000) {
          throw new ConflictException('AUTH_EMAIL_ALREADY_EXISTS');
        }
        throw error;
      }
    }

    if (!existingUser) {
      throw new UnauthorizedException('AUTH_ACCOUNT_NOT_FOUND');
    }

    const providerIdField =
      identity.provider === 'google' ? 'googleId' : 'facebookId';
    const currentProviderId = (existingUser as any)[providerIdField];
    if (currentProviderId && currentProviderId !== identity.providerId) {
      throw new UnauthorizedException('AUTH_SOCIAL_ID_MISMATCH');
    }

    const linkedUser = await this.usersService.linkSocialProvider(
      String(existingUser._id),
      identity.provider,
      identity.providerId,
      existingUser.avatar ? undefined : identity.avatar,
    );

    return this.buildAuthResponse(linkedUser);
  }

  private buildAuthResponse(user: any) {
    const token = this.jwtService.sign({
      sub: user._id,
      email: user.email,
      role: user.role,
    });
    const safeUser =
      typeof user?.toObject === 'function' ? user.toObject() : { ...user };
    delete safeUser.password;

    return { user: safeUser, accessToken: token };
  }

  private async verifySocialIdentity(
    provider: SocialProvider,
    token: string,
  ): Promise<SocialIdentity> {
    return provider === 'google'
      ? this.verifyGoogleIdentity(token)
      : this.verifyFacebookIdentity(token);
  }

  private async verifyGoogleIdentity(token: string): Promise<SocialIdentity> {
    const audiences = (
      process.env.GOOGLE_CLIENT_IDS ||
      process.env.GOOGLE_WEB_CLIENT_ID ||
      ''
    )
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean);

    if (audiences.length === 0) {
      throw new ServiceUnavailableException('AUTH_GOOGLE_NOT_CONFIGURED');
    }

    try {
      const ticket = await this.googleClient.verifyIdToken({
        idToken: token,
        audience: audiences,
      });
      const payload = ticket.getPayload();

      if (!payload?.sub || !payload.email || payload.email_verified !== true) {
        throw new UnauthorizedException('AUTH_GOOGLE_TOKEN_INVALID');
      }

      return {
        provider: 'google',
        providerId: payload.sub,
        email: payload.email.trim().toLowerCase(),
        name: payload.name?.trim() || payload.email.split('@')[0],
        avatar: payload.picture,
      };
    } catch (error) {
      if (error instanceof UnauthorizedException) throw error;
      throw new UnauthorizedException('AUTH_GOOGLE_TOKEN_INVALID');
    }
  }

  private async verifyFacebookIdentity(token: string): Promise<SocialIdentity> {
    const appId = process.env.FACEBOOK_APP_ID?.trim();
    const appSecret = process.env.FACEBOOK_APP_SECRET?.trim();
    const graphVersion = process.env.FACEBOOK_GRAPH_VERSION?.trim() || 'v26.0';

    if (!appId || !appSecret) {
      throw new ServiceUnavailableException('AUTH_FACEBOOK_NOT_CONFIGURED');
    }

    try {
      const appAccessToken = `${appId}|${appSecret}`;
      const debugResponse = await axios.get(
        `https://graph.facebook.com/${graphVersion}/debug_token`,
        {
          params: {
            input_token: token,
            access_token: appAccessToken,
          },
          timeout: 10000,
        },
      );
      const tokenData = debugResponse.data?.data;

      if (
        tokenData?.is_valid !== true ||
        String(tokenData?.app_id) !== appId ||
        !tokenData?.user_id
      ) {
        throw new UnauthorizedException('AUTH_FACEBOOK_TOKEN_INVALID');
      }

      const profileResponse = await axios.get(
        `https://graph.facebook.com/${graphVersion}/me`,
        {
          params: {
            fields: 'id,name,email,picture.type(large)',
            access_token: token,
          },
          timeout: 10000,
        },
      );
      const profile = profileResponse.data;

      if (!profile?.id || String(profile.id) !== String(tokenData.user_id)) {
        throw new UnauthorizedException('AUTH_FACEBOOK_TOKEN_INVALID');
      }
      if (!profile.email) {
        throw new BadRequestException('AUTH_FACEBOOK_EMAIL_REQUIRED');
      }

      return {
        provider: 'facebook',
        providerId: String(profile.id),
        email: String(profile.email).trim().toLowerCase(),
        name: String(profile.name || profile.email.split('@')[0]).trim(),
        avatar: profile.picture?.data?.url,
      };
    } catch (error) {
      if (
        error instanceof UnauthorizedException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }
      throw new UnauthorizedException('AUTH_FACEBOOK_TOKEN_INVALID');
    }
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
    // MAIL_USER can be configured separately; otherwise reuse the Gmail admin account.
    const mailUser = process.env.MAIL_USER || process.env.ADMIN_EMAIL;
    const mailPass = process.env.MAIL_PASS;

    if (!mailUser || !mailPass) {
      throw new Error(
        'Server chưa cấu hình MAIL_USER (hoặc ADMIN_EMAIL) / MAIL_PASS để gửi email',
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
      from: `"XuanNha Xanh" <${mailUser}>`,
      to: email,
      subject: 'XuanNha Xanh - Mật khẩu mới',
      html: `
        <h3>Xin chào,</h3>
        <p>Hệ thống <b>XuanNha Xanh</b> đã tạo mật khẩu mới cho tài khoản của bạn:</p>
        <h2 style="color:#e53935">${password}</h2>
        <p>Vui lòng đăng nhập và đổi lại mật khẩu ngay sau khi đăng nhập.</p>
        <br/>
        <p>Trân trọng,<br/><b>Đội ngũ XuanNha Xanh</b></p>
      `,
    });
  }
}
