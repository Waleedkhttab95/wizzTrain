import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';

export class ListFormsDto {
  /** Off by default: the list is a working shelf, not an archive. */
  @IsOptional()
  @Transform(({ value }) => (value === 'true' ? true : value === 'false' ? false : value))
  @IsBoolean({ message: 'قيمة غير صالحة' })
  includeArchived?: boolean;
}
