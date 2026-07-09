import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

export class ChatDto {
  @ApiProperty({
    description: 'Câu hỏi hoặc tin nhắn người dùng gửi cho Chat AI',
    example: 'Cho em hỏi có thịt bò ta không?',
  })
  @IsString()
  message: string;
}
