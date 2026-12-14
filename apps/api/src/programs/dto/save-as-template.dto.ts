import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

/**
 * `POST /programs/:id/save-as-template` — v0.5 F10.
 *
 * The title is optional: left out, the template takes the programme's own,
 * which is what the trainer means most of the time.
 */
export class SaveAsTemplateDto {
  @IsOptional()
  @IsString()
  @MinLength(2, { message: 'اسم الجدول قصير جدًا' })
  @MaxLength(160, { message: 'اسم الجدول طويل جدًا' })
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  title?: string;
}
