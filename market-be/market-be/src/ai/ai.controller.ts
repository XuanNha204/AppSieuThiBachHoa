import { Controller, Post, Body, Get } from '@nestjs/common';
import { AIService } from './ai.service';
import { ChatDto } from './chat.dto';

@Controller('ai')
export class AIController {
  constructor(private readonly ai: AIService) {}

  @Post('chat')
  async chat(@Body() chatDto: ChatDto) {
    const result = await this.ai.chat(chatDto.message);
    return {
      reply: result.reply,
      products: result.products,
    };
  }

  @Get('suggestions')
  getSuggestions() {
    return { suggestions: this.ai.getQuickSuggestions() };
  }
}
