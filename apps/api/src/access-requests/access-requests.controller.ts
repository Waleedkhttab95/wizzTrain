import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AccessRequestReceived } from '@wizzapp/shared';
import { ApiStandardErrors } from '../common/decorators/api-errors.decorator';
import { Public } from '../common/decorators/public.decorator';
import { AccessRequestsService } from './access-requests.service';
import { CreateAccessRequestDto } from './dto/create-access-request.dto';

/**
 * Decorator metadata is evaluated at class-definition time, before the DI
 * container exists, so this reads process.env directly — the same exception
 * `AuthController` makes for its login throttle, and for the same reason. The
 * values are still validated by the Joi schema at boot.
 *
 * Far tighter than login's five a minute: a coach fills this in once, so a
 * window measured in hours costs a real visitor nothing and costs a script
 * everything. Three an hour per IP also leaves room for the honest retry of
 * someone who mistyped their own number.
 */
const ACCESS_REQUEST_RATE_LIMIT = Number(process.env.ACCESS_REQUEST_RATE_LIMIT ?? 3);
const ACCESS_REQUEST_RATE_TTL_MS = Number(process.env.ACCESS_REQUEST_RATE_TTL_MS ?? 3_600_000);

@ApiTags('access-requests')
@ApiStandardErrors()
@Controller('access-requests')
export class AccessRequestsController {
  constructor(private readonly accessRequests: AccessRequestsService) {}

  /**
   * The landing page's request-access form.
   *
   * Public by necessity — the whole point is that the person has no account —
   * and therefore an unauthenticated write and an obvious spam target, which
   * is what the throttle above is for. It answers `{ received: true }` and
   * nothing else: no id, no echo, nothing to probe the table with.
   */
  @Public()
  @ApiOperation({
    summary: 'Ask for a trainer account',
    description:
      'Files a name, a WhatsApp number and a trainee-count band for a human to follow up on. No bearer token; heavily rate-limited.',
  })
  @Throttle({
    default: { limit: ACCESS_REQUEST_RATE_LIMIT, ttl: ACCESS_REQUEST_RATE_TTL_MS },
  })
  @HttpCode(HttpStatus.CREATED)
  @Post()
  create(@Body() dto: CreateAccessRequestDto): Promise<AccessRequestReceived> {
    return this.accessRequests.create(dto);
  }
}
