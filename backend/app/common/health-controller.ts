import { Controller, Get, HttpCode } from '@nestjs/common';
import { Public } from '../auth/is-public.ts';

@Controller()
@Public()
export class HealthController {
  @Get('health')
  @HttpCode(200)
  health() {
    return { status: 'ok', service: 'wenxi-api' };
  }
}
