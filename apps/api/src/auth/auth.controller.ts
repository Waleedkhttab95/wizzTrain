import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type {
  AuthenticatedUser,
  CoachSetupLookupResponse,
  LoginResponse,
  PasswordChangedResponse,
} from '@wizzapp/shared';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { AuthService } from './auth.service';
import { AcceptCoachSetupDto } from './dto/accept-coach-setup.dto';
import { AcceptInviteDto } from './dto/accept-invite.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LoginDto } from './dto/login.dto';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiStandardErrors } from '../common/decorators/api-errors.decorator';

/**
 * Decorator metadata is evaluated at class-definition time, before the DI
 * container exists, so this is the one place that reads process.env directly
 * rather than going through ConfigService. The values are still validated by
 * the Joi schema at boot.
 */
const LOGIN_RATE_LIMIT = Number(process.env.LOGIN_RATE_LIMIT ?? 5);
const LOGIN_RATE_TTL_MS = Number(process.env.LOGIN_RATE_TTL_MS ?? 60_000);

/** v0.5 §F12 sets this one explicitly: 10 requests a minute per IP. */
const INVITE_RATE_LIMIT = Number(process.env.INVITE_RATE_LIMIT ?? 10);

@ApiTags('auth')
@ApiStandardErrors()
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  /** Tighter limit than the global one: login is the credential-stuffing target. */
  @Public()
  @ApiOperation({
    summary: 'Log in as an admin, a coach or a trainee',
    description:
      'Resolves the email against all three account tables and returns a JWT carrying the role. No bearer token is required.',
  })
  @Throttle({ default: { limit: LOGIN_RATE_LIMIT, ttl: LOGIN_RATE_TTL_MS } })
  @HttpCode(HttpStatus.OK)
  @Post('login')
  login(@Body() dto: LoginDto): Promise<LoginResponse> {
    return this.authService.login(dto);
  }

  /**
   * v0.5 F12 — what the invite page shows before the client sets a password.
   *
   * Public and guessable by construction, so it is throttled and answers with
   * one generic message for every failure: expired, used, unknown and
   * archived are indistinguishable from outside.
   */
  @Public()
  @ApiOperation({
    summary: 'Look up a client invite',
    description: 'Returns the invited client name, or 400 for any invalid or expired token.',
  })
  @Throttle({ default: { limit: INVITE_RATE_LIMIT, ttl: LOGIN_RATE_TTL_MS } })
  @Get('invite/:token')
  lookupInvite(@Param('token') token: string): Promise<{ clientName: string }> {
    return this.authService.lookupInvite(token);
  }

  /** v0.5 F12 — sets the password and signs the client straight in. */
  @Public()
  @ApiOperation({
    summary: 'Accept a client invite',
    description: 'Sets the password on a pending client and returns a JWT. Single use.',
  })
  @Throttle({ default: { limit: INVITE_RATE_LIMIT, ttl: LOGIN_RATE_TTL_MS } })
  @HttpCode(HttpStatus.OK)
  @Post('accept-invite')
  acceptInvite(@Body() dto: AcceptInviteDto): Promise<LoginResponse> {
    return this.authService.acceptInvite(dto);
  }

  /**
   * A coach's setup link, looked up before the form is shown.
   *
   * Public and guessable by construction, exactly like the trainee invite
   * above, so it is throttled the same way and answers with one generic
   * message for every failure: expired, spent, unknown and suspended are
   * indistinguishable from outside.
   */
  @Public()
  @ApiOperation({
    summary: 'Look up a coach setup link',
    description:
      'Returns the coach name, and whether the link resets a password rather than setting the first. 400 for any invalid or expired token.',
  })
  @Throttle({ default: { limit: INVITE_RATE_LIMIT, ttl: LOGIN_RATE_TTL_MS } })
  @Get('coach-setup/:token')
  lookupCoachSetup(@Param('token') token: string): Promise<CoachSetupLookupResponse> {
    return this.authService.lookupCoachSetup(token);
  }

  /** Sets the coach's password and signs them straight in. Single use. */
  @Public()
  @ApiOperation({
    summary: 'Accept a coach setup link',
    description:
      'Sets the password on the coach the token belongs to and returns a JWT. Single use, and it ends every session opened under the previous password.',
  })
  @Throttle({ default: { limit: INVITE_RATE_LIMIT, ttl: LOGIN_RATE_TTL_MS } })
  @HttpCode(HttpStatus.OK)
  @Post('coach-setup')
  acceptCoachSetup(@Body() dto: AcceptCoachSetupDto): Promise<LoginResponse> {
    return this.authService.acceptCoachSetup(dto);
  }

  /**
   * Rate-limited like login: both endpoints take a password and tell the
   * caller whether it was right, so both are worth guessing against.
   */
  @ApiOperation({
    summary: 'Change your own password',
    description:
      'Works for either role. Requires the current password as well as the bearer token. Ends every other session and returns a fresh token for this one.',
  })
  @ApiBearerAuth('bearer')
  @Throttle({ default: { limit: LOGIN_RATE_LIMIT, ttl: LOGIN_RATE_TTL_MS } })
  @HttpCode(HttpStatus.OK)
  @Post('password')
  changePassword(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ChangePasswordDto,
  ): Promise<PasswordChangedResponse> {
    return this.authService.changePassword(user, dto);
  }

  /** Lets the web app restore a session on reload without decoding the JWT itself. */
  @ApiOperation({ summary: 'The caller identity behind the current token' })
  @ApiBearerAuth('bearer')
  @Get('me')
  me(@CurrentUser() user: AuthenticatedUser): AuthenticatedUser {
    return user;
  }
}
