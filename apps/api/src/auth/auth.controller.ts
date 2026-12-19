import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/auth.decorators';
import { AuthService } from './auth.service';
import { LoginDto, RegisterDto } from './dto/auth.dto';
import { ACCESS_COOKIE, REFRESH_COOKIE, REFRESH_COOKIE_PATH } from './auth.constants';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {}

  @Public()
  @Post('register')
  @ApiOperation({ summary: 'Register a volunteer, shelter or collection centre account' })
  async register(
    @Body() dto: RegisterDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const session = await this.authService.register(dto, this.metadataFrom(request));
    this.writeCookies(response, session);
    return {
      user: session.user,
      accessToken: session.accessToken,
      expiresIn: session.accessExpiresInSeconds,
    };
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  @ApiOperation({ summary: 'Sign in and receive an access token plus refresh cookie' })
  async login(
    @Body() dto: LoginDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const session = await this.authService.login(dto, this.metadataFrom(request));
    this.writeCookies(response, session);
    return {
      user: session.user,
      accessToken: session.accessToken,
      expiresIn: session.accessExpiresInSeconds,
    };
  }

  @Public()
  @Post('refresh')
  @HttpCode(200)
  @ApiOperation({ summary: 'Rotate the refresh token and issue a new access token' })
  async refresh(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const rawToken = (request.cookies as Record<string, string> | undefined)?.[REFRESH_COOKIE];
    try {
      const session = await this.authService.refresh(rawToken, this.metadataFrom(request));
      this.writeCookies(response, session);
      return {
        user: session.user,
        accessToken: session.accessToken,
        expiresIn: session.accessExpiresInSeconds,
      };
    } catch (error) {
      this.clearCookies(response);
      throw error;
    }
  }

  @Public()
  @Post('logout')
  @HttpCode(200)
  @ApiOperation({ summary: 'Revoke the current session and clear auth cookies' })
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const rawToken = (request.cookies as Record<string, string> | undefined)?.[REFRESH_COOKIE];
    await this.authService.logout(rawToken);
    this.clearCookies(response);
    return { success: true };
  }

  @Get('me')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Return the authenticated user and organisation' })
  @ApiOkResponse({ description: 'Current user profile' })
  async me(@CurrentUser() user: AuthUser) {
    const profile = await this.authService.me(user.id);
    return profile;
  }

  private metadataFrom(request: Request) {
    return {
      userAgent: request.headers['user-agent'],
      ipAddress: request.ip,
    };
  }

  private writeCookies(response: Response, session: {
    accessToken: string;
    refreshToken: string;
    accessExpiresInSeconds: number;
    refreshExpiresInSeconds: number;
  }): void {
    const secure = this.configService.get<boolean>('COOKIE_SECURE') === true;
    response.cookie(ACCESS_COOKIE, session.accessToken, {
      httpOnly: true,
      secure,
      sameSite: 'lax',
      path: '/',
      maxAge: session.accessExpiresInSeconds * 1000,
    });
    response.cookie(REFRESH_COOKIE, session.refreshToken, {
      httpOnly: true,
      secure,
      sameSite: 'lax',
      path: REFRESH_COOKIE_PATH,
      maxAge: session.refreshExpiresInSeconds * 1000,
    });
  }

  private clearCookies(response: Response): void {
    const secure = this.configService.get<boolean>('COOKIE_SECURE') === true;
    response.clearCookie(ACCESS_COOKIE, {
      httpOnly: true,
      secure,
      sameSite: 'lax',
      path: '/',
    });
    response.clearCookie(REFRESH_COOKIE, {
      httpOnly: true,
      secure,
      sameSite: 'lax',
      path: REFRESH_COOKIE_PATH,
    });
  }
}
