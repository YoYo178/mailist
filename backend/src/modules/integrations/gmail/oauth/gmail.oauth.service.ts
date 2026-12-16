import env from '@/env.js';
import { createGoogleOauth2Client } from '@/infrastructure/google/oauth.client.js';
import type { Auth } from 'googleapis';
import { InvalidGoogleAccountError, UnverifiedGoogleAccountError } from '../gmail.errors.js';

const scopes = ['openid', 'email', 'profile', 'https://www.googleapis.com/auth/gmail.readonly'];
export const GMAIL_SEND_SCOPE = 'https://www.googleapis.com/auth/gmail.send';

export class GmailOauthService {
  constructor(private oauth2Client: Auth.OAuth2Client) {}

  getAuthorizationUrl(state: string, allowSend = false): string {
    return this.oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: allowSend ? [...scopes, GMAIL_SEND_SCOPE] : scopes,
      state,
      include_granted_scopes: true,
      prompt: 'consent',
    });
  }

  async exchangeCode(code: string) {
    const client = createGoogleOauth2Client();
    const { tokens } = await client.getToken(code);
    return tokens;
  }

  async getAccountIdentity(idToken: string) {
    const ticket = await this.oauth2Client.verifyIdToken({
      idToken,
      audience: env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();

    if (!payload?.sub || !payload.email) throw InvalidGoogleAccountError();

    if (!payload.email_verified) throw UnverifiedGoogleAccountError();

    return {
      providerAccountId: payload.sub,
      email: payload.email,
      name: payload.name,
      picture: payload.picture,
    };
  }

  async refreshAccessToken(refreshToken: string) {
    const client = createGoogleOauth2Client();
    client.setCredentials({ refresh_token: refreshToken });

    const { credentials } = await client.refreshAccessToken();
    return credentials;
  }

  async revokeToken(token: string): Promise<void> {
    const client = createGoogleOauth2Client();
    await client.revokeToken(token);
  }
}
