import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsString,
  Matches,
  MinLength,
  ValidateIf,
} from 'class-validator';

export type SocialProvider = 'google' | 'facebook';
export type SocialAuthMode = 'login' | 'register';

export class SocialAuthDto {
  @ApiProperty({ enum: ['google', 'facebook'] })
  @IsIn(['google', 'facebook'])
  provider: SocialProvider;

  @ApiProperty({ enum: ['login', 'register'] })
  @IsIn(['login', 'register'])
  mode: SocialAuthMode;

  @ApiProperty({ description: 'Google ID token hoặc Facebook access token' })
  @IsString()
  @MinLength(20)
  token: string;

  @ApiProperty({
    required: false,
    example: '0829992812',
    description: 'Bắt buộc khi đăng ký bằng tài khoản xã hội',
  })
  @ValidateIf((dto: SocialAuthDto) => dto.mode === 'register')
  @IsString()
  @Matches(/^\d{10}$/, {
    message: 'Số điện thoại phải gồm đúng 10 chữ số',
  })
  phone?: string;
}
