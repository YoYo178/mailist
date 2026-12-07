import env from '@/env.js';
import type { TApiResponse } from '@/lib/api.lib.js';
import { HttpStatus } from '@/lib/http.lib.js';
import { UserSerializer } from '@/modules/users/user.serializer.js';
import type { Request, Response } from 'express';
import { UnauthorizedUserError } from './auth.errors.js';
import { loginSchema, registerSchema } from './auth.schema.js';
import type { AuthService } from './auth.service.js';

export class AuthController {
  constructor(private authService: AuthService) {
    this.bindMethods();
  }

  private bindMethods() {
    this.register = this.register.bind(this);
    this.login = this.login.bind(this);
    this.logout = this.logout.bind(this);
    this.getMe = this.getMe.bind(this);
  }

  async register(req: Request): Promise<TApiResponse> {
    const validatedBody = registerSchema.parse(req.body);

    const user = await this.authService.handleRegister(validatedBody);

    return {
      data: UserSerializer.serialize(user),
      message: 'User created successfully',
      statusCode: HttpStatus.CREATED,
      success: true,
    };
  }

  async login(req: Request): Promise<TApiResponse> {
    const validatedBody = loginSchema.parse(req.body);

    const user = await this.authService.handleLogin(validatedBody);

    await new Promise<void>((resolve, reject) => {
      req.session.regenerate((error) => {
        if (error) reject(error);
        else resolve();
      });
    });

    req.session.userId = user._id.toString();

    return {
      data: UserSerializer.serialize(user),
      message: 'Logged in successfully',
      statusCode: HttpStatus.OK,
      success: true,
    };
  }

  async logout(req: Request, res: Response): Promise<TApiResponse> {
    await new Promise<void>((resolve, reject) => {
      req.session.destroy((error) => {
        if (error) reject(error);
        else resolve();
      });
    });

    res.clearCookie('mailist.sid', {
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
    });

    return {
      statusCode: HttpStatus.NO_CONTENT,
    };
  }

  getMe(req: Request): TApiResponse {
    if (!req.user) throw UnauthorizedUserError();

    return {
      data: UserSerializer.serialize(req.user),
      message: 'Fetched data succesfully',
      statusCode: HttpStatus.OK,
      success: true,
    };
  }
}
