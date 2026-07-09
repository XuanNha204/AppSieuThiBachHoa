import { IsString, IsNumber, IsNotEmpty } from 'class-validator';
import { Type } from 'class-transformer';

export class SepayWebhookDto {
  @IsString()
  @IsNotEmpty()
  id: string;

  @IsString()
  @IsNotEmpty()
  content: string;

  @IsNumber()
  @Type(() => Number)
  transferAmount: number;
}

export class SepayWebhookHeadersDto {
  'x-sepay-signature'?: string;
  'x-sepay-timestamp'?: string;
}
