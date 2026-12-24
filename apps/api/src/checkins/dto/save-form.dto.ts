import { Transform } from 'class-transformer';
import { IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

/** Creating a check-in form. `UpdateFormDto` reuses it with every field optional. */
export class SaveFormDto {
  @IsString({ message: 'عنوان النموذج مطلوب' })
  @MinLength(2, { message: 'العنوان قصير جدًا' })
  @MaxLength(120, { message: 'العنوان طويل جدًا' })
  @Transform(trim)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500, { message: 'الوصف طويل جدًا' })
  @Transform(trim)
  description?: string;

  /**
   * Omitted for a template on the trainer's library; set to build a form that
   * belongs to one trainee and may be edited without touching anybody else.
   * The service checks the trainee is this trainer's before writing it.
   */
  @IsOptional()
  @IsUUID('4', { message: 'المتدرب غير صالح' })
  clientId?: string;
}
