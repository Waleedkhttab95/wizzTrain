import { IsUUID } from 'class-validator';

/** `POST /admin/trainees/:id/coach` — moving a trainee to another coach. */
export class ReassignTraineeDto {
  @IsUUID('4', { message: 'المدرب غير صالح' })
  coachId!: string;
}
