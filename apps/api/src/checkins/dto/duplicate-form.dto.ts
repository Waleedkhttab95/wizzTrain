import { IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { Transform } from 'class-transformer';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

/**
 * Copying a form, so it can be tuned for one trainee without disturbing the
 * original.
 *
 * This is how "customize this check-in for this trainee" is done, and it is a
 * copy rather than a flag because the alternative — an override layer on a
 * shared form — has to answer what happens to the override when the template
 * changes underneath it. A copy has no such question: from the moment it is
 * made it is a separate form, and the template may be edited or retired
 * without touching it.
 */
export class DuplicateFormDto {
  /** Who the copy belongs to. Omitted, the copy is another library template. */
  @IsOptional()
  @IsUUID('4', { message: 'المتدرب غير صالح' })
  clientId?: string;

  /** Defaults to the original's title with a suffix. */
  @IsOptional()
  @IsString({ message: 'العنوان غير صالح' })
  @MinLength(2, { message: 'العنوان قصير جدًا' })
  @MaxLength(120, { message: 'العنوان طويل جدًا' })
  @Transform(trim)
  title?: string;
}
