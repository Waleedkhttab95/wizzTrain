import { Global, Module } from '@nestjs/common';
import { ClockService } from './clock.service';

/**
 * Global, because "what day is it" is asked from every corner of the app and
 * threading a provider through each module would only make the wrong answer —
 * calling `new Date()` locally — the path of least resistance.
 */
@Global()
@Module({
  providers: [ClockService],
  exports: [ClockService],
})
export class ClockModule {}
