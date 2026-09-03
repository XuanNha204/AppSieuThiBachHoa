import { Controller, Post, Body, Get, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AIService } from './ai.service';
import { ChatDto } from './chat.dto';

@Controller('ai')
export class AIController {
  constructor(private readonly ai: AIService) {}

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Post('chat')
  async chat(@Req() req: any, @Body() chatDto: ChatDto) {
    const userId = req.user?._id ?? req.user?.id;
    return this.ai.chat(chatDto.message, userId, chatDto.language || 'vi');
  }

  @Get('suggestions')
  getSuggestions() {
    return { suggestions: this.ai.getQuickSuggestions() };
  }
}
