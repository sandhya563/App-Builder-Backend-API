import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FirebaseService } from '../../core/database/firebase.service';
import { HighLevelConfig } from '../../common/configs/highlevel.config';

@Injectable()
export class AuthService {
  constructor(
    private firebaseService: FirebaseService,
    private configService: ConfigService,
  ) {}

  getHighLevelAuthUrl(userId: string): string {
    const clientId = this.configService.get<string>('HIGHLEVEL_CLIENT_ID');
    const redirectUri = this.configService.get<string>('HIGHLEVEL_REDIRECT_URI');
    const scopes = HighLevelConfig.scopes.join(' ');

    const params = new URLSearchParams({
      response_type: 'code',
      client_id: clientId!,
      redirect_uri: redirectUri!,
      scope: scopes,
      state: userId,
    });

    return `${HighLevelConfig.authUrl}?${params.toString()}`;
  }

  async handleHighLevelCallback(
    code: string,
    state: string,
  ): Promise<{ locationId: string }> {
    const clientId = this.configService.get<string>('HIGHLEVEL_CLIENT_ID');
    const clientSecret = this.configService.get<string>(
      'HIGHLEVEL_CLIENT_SECRET',
    );
    const redirectUri = this.configService.get<string>('HIGHLEVEL_REDIRECT_URI');

    const response = await fetch(HighLevelConfig.tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        client_id: clientId!,
        client_secret: clientSecret!,
        redirect_uri: redirectUri!,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new UnauthorizedException(
        `HighLevel token exchange failed: ${error}`,
      );
    }

    const tokenData = await response.json();

    // Store tokens in Firestore scoped to user
    const userId = state;
    await this.firebaseService.firestore
      .collection('users')
      .doc(userId)
      .set(
        {
          highlevel: {
            accessToken: tokenData.access_token,
            refreshToken: tokenData.refresh_token,
            expiresAt: Date.now() + tokenData.expires_in * 1000,
            locationId: tokenData.locationId,
            scope: tokenData.scope,
            updatedAt: new Date().toISOString(),
          },
        },
        { merge: true },
      );

    return { locationId: tokenData.locationId };
  }

  async refreshHighLevelToken(userId: string): Promise<string> {
    const userDoc = await this.firebaseService.firestore
      .collection('users')
      .doc(userId)
      .get();

    const userData = userDoc.data();
    if (!userData?.highlevel?.refreshToken) {
      throw new UnauthorizedException('No HighLevel connection found');
    }

    const { refreshToken, expiresAt, accessToken } = userData.highlevel;

    // Return existing token if not expired (with 5 min buffer)
    if (expiresAt > Date.now() + 5 * 60 * 1000) {
      return accessToken;
    }

    const clientId = this.configService.get<string>('HIGHLEVEL_CLIENT_ID');
    const clientSecret = this.configService.get<string>(
      'HIGHLEVEL_CLIENT_SECRET',
    );

    const response = await fetch(HighLevelConfig.tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
        client_id: clientId!,
        client_secret: clientSecret!,
      }),
    });

    if (!response.ok) {
      throw new UnauthorizedException('Failed to refresh HighLevel token');
    }

    const tokenData = await response.json();

    await this.firebaseService.firestore
      .collection('users')
      .doc(userId)
      .set(
        {
          highlevel: {
            accessToken: tokenData.access_token,
            refreshToken: tokenData.refresh_token,
            expiresAt: Date.now() + tokenData.expires_in * 1000,
            updatedAt: new Date().toISOString(),
          },
        },
        { merge: true },
      );

    return tokenData.access_token;
  }

  async getHighLevelConnection(
    userId: string,
  ): Promise<{ connected: boolean; locationId?: string }> {
    const userDoc = await this.firebaseService.firestore
      .collection('users')
      .doc(userId)
      .get();

    const userData = userDoc.data();
    if (!userData?.highlevel?.locationId) {
      return { connected: false };
    }

    return {
      connected: true,
      locationId: userData.highlevel.locationId,
    };
  }
}
