import { ApiProperty, PartialType } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDate,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

// Enum chuẩn cho discountType
export enum PromotionDiscountType {
  PERCENT = 'percent',
  FIXED = 'fixed',
}

export class CreatePromotionDto {
  @ApiProperty({ description: 'Promotion code (unique)' })
  @IsString()
  @IsNotEmpty()
  code: string;

  @ApiProperty({
    enum: PromotionDiscountType,
    description: 'Loại giảm giá: percent hoặc fixed',
  })
  @IsEnum(PromotionDiscountType, {
    message: 'discountType must be one of: percent, fixed',
  })
  discountType: PromotionDiscountType;

  @ApiProperty({ description: 'Giá trị giảm (phần trăm hoặc số tiền)' })
  @Type(() => Number)
  @IsNumber()
  @IsNotEmpty()
  discountValue: number;

  @ApiProperty({ description: 'Số lượng voucher', minimum: 1 })
  @Type(() => Number)
  @IsNumber()
  @IsNotEmpty()
  @Min(1)
  quantity: number;

  @ApiProperty({
    required: false,
    description: 'Ngày bắt đầu áp dụng',
    type: String,
    format: 'date-time',
  })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  startAt?: Date;

  @ApiProperty({
    required: false,
    description: 'Ngày kết thúc áp dụng',
    type: String,
    format: 'date-time',
  })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  endAt?: Date;

  @ApiProperty({
    required: false,
    description: 'Đang hoạt động hay không',
    default: true,
  })
  @IsBoolean()
  @IsOptional()
  active?: boolean = true;

  // ========= Điều kiện hiển thị cho user =========
  @ApiProperty({
    required: false,
    description: 'Điều kiện sử dụng hiển thị cho người dùng',
  })
  @IsString()
  @IsOptional()
  userCondition?: string;

  // ========= Ghi chú / điều kiện nội bộ admin =========
  @ApiProperty({
    required: false,
    description: 'Ghi chú / điều kiện nội bộ cho admin',
  })
  @IsString()
  @IsOptional()
  adminCondition?: string;

  // ========= Điều kiện tối thiểu đơn hàng (áp dụng thực tế) =========
  @ApiProperty({
    required: false,
    description: 'Giá trị đơn hàng tối thiểu để áp dụng (VND)',
  })
  @Type(() => Number)
  @IsNumber()
  @IsOptional()
  @Min(0)
  minOrderAmount?: number;
}

export class UpdatePromotionDto extends PartialType(CreatePromotionDto) {}
