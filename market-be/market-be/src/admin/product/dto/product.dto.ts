import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from "class-validator";
import { Transform } from "class-transformer";
import {
  CATEGORY_VALUES,
  CATEGORY_VALUES_SET,
  normalizeCategory,
} from "../../../config/constants/category";

export { CATEGORY_VALUES, CATEGORY_VALUES_SET, normalizeCategory };

export type ProductCategory = (typeof CATEGORY_VALUES)[number];

export class CreateProductDto {
  @ApiProperty({ example: "Rau xanh" })
  @IsString()
  @IsNotEmpty({ message: "Tên sản phẩm là bắt buộc" })
  name: string;

  @ApiPropertyOptional({ example: "Mô tả sản phẩm" })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({ example: 20000 })
  @IsNumber({}, { message: "Giá phải là số" })
  @Min(1, { message: "Giá phải lớn hơn 0" })
  price: number;

  @ApiPropertyOptional({ example: 50 })
  @IsInt({ message: "Tồn kho phải là số nguyên" })
  @Min(0, { message: "Tồn kho không được âm" })
  @IsOptional()
  stock?: number;

  @ApiPropertyOptional({ example: "vegetable" })
  @IsString()
  @IsOptional()
  @Transform(({ value }) => (value ? normalizeCategory(value) : undefined))
  category?: string;

  @ApiPropertyOptional({ example: "Kg" })
  @IsString()
  @IsOptional()
  unit?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsString({ each: true })
  @IsOptional()
  images?: string[];
}

export class UpdateProductDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  name?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional()
  @IsNumber({}, { message: "Giá phải là số" })
  @Min(1, { message: "Giá phải lớn hơn 0" })
  @IsOptional()
  price?: number;

  @ApiPropertyOptional()
  @IsInt({ message: "Tồn kho phải là số nguyên" })
  @Min(0, { message: "Tồn kho không được âm" })
  @IsOptional()
  stock?: number;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  @Transform(({ value }) => (value ? normalizeCategory(value) : undefined))
  category?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  unit?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsString({ each: true })
  @IsOptional()
  images?: string[];
}

export class ExcelImportRowDto {
  name: string;
  unit?: string;
  description?: string;
  price: number;
  stock?: number;
  category?: string;
  images?: string[];
}
