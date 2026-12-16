import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class FinishWorkoutDto {
  @ApiProperty({
    description:
      'The program day being ended. Sent explicitly rather than inferred: the client picks which day they are training, and the app must record the one they chose, not the one the server would have guessed.',
    format: 'uuid',
  })
  @IsUUID()
  dayId!: string;
}
