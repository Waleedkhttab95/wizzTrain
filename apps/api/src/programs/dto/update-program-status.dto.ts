import { IsIn } from 'class-validator';
import type { ProgramStatus } from '@wizzapp/shared';

/** `PATCH /programs/:id/status` — v0.5 F10. */
export class UpdateProgramStatusDto {
  @IsIn(['DRAFT', 'PUBLISHED'], { message: 'الحالة يجب أن تكون DRAFT أو PUBLISHED' })
  status!: ProgramStatus;
}
