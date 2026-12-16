import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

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
}
