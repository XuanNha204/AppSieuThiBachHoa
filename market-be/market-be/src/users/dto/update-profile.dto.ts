// src/users/dto/update-profile.dto.ts
import { ApiProperty } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Min,
} from 'class-validator';

export class UpdateProfileDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @Matches(/^\d{10}$/, {
    message: 'Số điện thoại phải gồm đúng 10 chữ số',
  })
  phone?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  avatar?: string;

  // Add other fields (e.g. address) as needed
}

export class AddCartDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  productId: string;

  @ApiProperty()
  @IsInt()
  @Min(1)
  quantity: number;
}

export class CreateOrderDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  cartId: string;

  @ApiProperty()
  @IsString()
  @Matches(/^\d{10}$/, {
    message: 'Số điện thoại phải gồm đúng 10 chữ số',
  })
  phone: string;

  @ApiProperty()
  @IsString()
  address: string;

  @ApiProperty()
  @IsString()
  @IsOptional()
  note?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  promotionCode?: string;

  @ApiProperty({
    required: false,
    enum: ['COD', 'BANK_TRANSFER'],
    default: 'COD',
  })
  @IsString()
  @IsOptional()
  paymentMethod?: string;
}

export class CartItemDto {
  @ApiProperty()
  productId: string;

  @ApiProperty()
  quantity: number;
}

export class UpdateCartDto {
  @ApiProperty()
  @IsString()
  productId: string;

  @ApiProperty()
  @IsInt()
  @Min(1)
  quantity: number;
}
