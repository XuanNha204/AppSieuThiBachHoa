import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString } from 'class-validator';

export class ChatDto {
  @ApiProperty({
    description: 'Câu hỏi hoặc tin nhắn người dùng gửi cho Chat AI',
    example: 'Cho em hỏi có thịt bò ta không?',
  })
  @IsString()
  message: string;

  @ApiProperty({ required: false, enum: ['vi', 'en'], default: 'vi' })
  @IsOptional()
  @IsIn(['vi', 'en'])
  language?: 'vi' | 'en';
}
