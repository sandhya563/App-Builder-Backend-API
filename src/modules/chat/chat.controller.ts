import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import express from 'express';
import { ChatService } from './chat.service';
import { SendMessageDto } from './dto/send-message.dto';
import { FirebaseAuthGuard } from '../../common/guards/firebase-auth.guard';
import {
  CurrentUser,
  AuthUser,
} from '../../common/decorators/current-user.decorator';
import { ResponseHelper } from '../../common/helpers/response.helper';

@ApiTags('Chat')
@ApiBearerAuth()
@UseGuards(FirebaseAuthGuard)
@Controller('projects/:projectId/chat')
export class ChatController {
  constructor(private chatService: ChatService) {}

  @Get('history')
  @ApiOperation({ summary: 'Get chat history for a project' })
  async getHistory(
    @Param('projectId') projectId: string,
    @CurrentUser() user: AuthUser,
  ) {
    const messages = await this.chatService.getChatHistory(
      projectId,
      user.uid,
    );
    return ResponseHelper.success(messages);
  }

  @Post('generate')
  @ApiOperation({ summary: 'Send message and stream AI generation (SSE)' })
  @Throttle({ short: { ttl: 60000, limit: 5 } })
  async generate(
    @Param('projectId') projectId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: SendMessageDto,
    @Res() res: express.Response,
  ) {
    await this.chatService.streamGeneration(
      projectId,
      user.uid,
      dto.message,
      res,
    );
  }
}
