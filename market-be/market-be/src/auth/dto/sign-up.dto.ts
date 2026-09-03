// dto/sign-up.dto.ts
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, Matches, MinLength } from 'class-validator';

export class SignUpDto {
  @ApiProperty()
  @IsString()
  readonly name: string;

  @ApiProperty()
  @IsEmail()
  @Transform(({ value }) => String(value).trim().toLowerCase())
  readonly email: string;

  @ApiProperty({ example: '0829992812' })
  @IsString()
  @Matches(/^\d{10}$/, {
    message: 'Số điện thoại phải gồm đúng 10 chữ số',
  })
  readonly phone: string;

  @ApiProperty()
  @IsString()
  @MinLength(8)
  readonly password: string;
}
