import { Controller, Get, Query, Res, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import express from 'express';
import { AuthService } from './auth.service';
import { FirebaseAuthGuard } from '../../common/guards/firebase-auth.guard';
import {
  CurrentUser,
  AuthUser,
} from '../../common/decorators/current-user.decorator';
import { ResponseHelper } from '../../common/helpers/response.helper';
import { ConfigService } from '@nestjs/config';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private configService: ConfigService,
  ) {}

  @Get('highlevel/connect')
  @UseGuards(FirebaseAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get HighLevel OAuth authorization URL' })
  getHighLevelAuthUrl(@CurrentUser() user: AuthUser) {
    const url = this.authService.getHighLevelAuthUrl(user.uid);
    return ResponseHelper.success({ url });
  }

  @Get('highlevel/callback')
  @ApiOperation({ summary: 'HighLevel OAuth callback handler' })
  async handleHighLevelCallback(
    @Query('code') code: string,
    @Query('state') state: string,
    @Res() res: express.Response,
  ) {
    await this.authService.handleHighLevelCallback(code, state);
    const frontendUrl = this.configService.get<string>('FRONTEND_URL');
    res.redirect(`${frontendUrl}/dashboard?hl_connected=true`);
  }

  @Get('highlevel/status')
  @UseGuards(FirebaseAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Check HighLevel connection status' })
  async getConnectionStatus(@CurrentUser() user: AuthUser) {
    const status = await this.authService.getHighLevelConnection(user.uid);
    return ResponseHelper.success(status);
  }
}
