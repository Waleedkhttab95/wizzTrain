import { Transform } from 'class-transformer';
import { IsIn, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { ACCESS_REQUEST, TRAINEE_BANDS, type TraineeBand } from '@wizzapp/shared';

/**
 * Keeps only `+` and digits, and only a leading `+`.
 *
 * Coaches write numbers every way there is — `0501234567`, `+966 50 123 4567`,
 * `(050) 123-4567`, `00966501234567`. All of those are the same number and all
 * of them should be accepted; what gets stored is the digits.
 */
const normaliseNumber = ({ value }: { value: unknown }): unknown => {
  if (typeof value !== 'string') return value;
  const kept = value.replace(/[^\d+]/g, '');
  return kept.startsWith('+') ? `+${kept.slice(1).replace(/\+/g, '')}` : kept.replace(/\+/g, '');
};

const { nameMin, nameMax, whatsappMinDigits, whatsappMaxDigits } = ACCESS_REQUEST;

export class CreateAccessRequestDto {
  @IsString({ message: 'الاسم مطلوب' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @MinLength(nameMin, { message: 'الاسم يجب ألا يقل عن حرفين' })
  @MaxLength(nameMax, { message: 'الاسم طويل جدًا' })
  name!: string;

  /**
   * Loose on purpose. A landing-page form that rejects a real number costs a
   * coach we will never hear from again, which is far more expensive than a
   * wrong number a human notices on the first WhatsApp message. So: any 9 to
   * 15 digits, with or without a country code. That accepts `0501234567`,
   * `+966501234567` and every Gulf country's mobile format, and still refuses
   * free text and obvious junk.
   */
  @IsString({ message: 'رقم الواتساب مطلوب' })
  @Transform(normaliseNumber)
  @Matches(new RegExp(`^\\+?\\d{${whatsappMinDigits},${whatsappMaxDigits}}$`), {
    message: 'رقم واتساب غير صالح — اكتبه هكذا: 0501234567 أو +966501234567',
  })
  whatsapp!: string;

  @IsIn(TRAINEE_BANDS, { message: 'اختر عدد متدربيك الحالي' })
  traineeBand!: TraineeBand;
}
