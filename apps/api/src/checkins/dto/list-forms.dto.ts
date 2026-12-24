import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsUUID } from 'class-validator';

export class ListFormsDto {
  /** Off by default: the list is a working shelf, not an archive. */
  @IsOptional()
  @Transform(({ value }) => (value === 'true' ? true : value === 'false' ? false : value))
  @IsBoolean({ message: 'قيمة غير صالحة' })
  includeArchived?: boolean;

  /**
   * Also include the forms belonging to this one trainee. Without it the list
   * is templates only, which is what the library wants; with it, it is what
   * can be assigned to that trainee.
   */
  @IsOptional()
  @IsUUID('4', { message: 'المتدرب غير صالح' })
  forClientId?: string;
}
