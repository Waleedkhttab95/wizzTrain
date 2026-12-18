import { IsString, MaxLength, MinLength } from 'class-validator';

/**
 * `POST /auth/coach-setup` — a coach choosing their own password from the
 * one-time link an admin handed over.
 *
 * Identical in shape to `AcceptInviteDto`, and kept separate rather than
 * shared: the two are different public endpoints against different tables, and
 * a single DTO would invite a single handler.
 */
export class AcceptCoachSetupDto {
  @IsString({ message: 'الرابط غير صالح' })
  @MinLength(1, { message: 'الرابط غير صالح' })
  token!: string;

  // The spec's floor is 8. The upper bound is bcrypt's: it silently truncates
  // past 72 bytes, so a longer password would not be the one being set.
  @IsString({ message: 'كلمة المرور مطلوبة' })
  @MinLength(8, { message: 'كلمة المرور يجب أن تكون 8 أحرف على الأقل' })
  @MaxLength(72, { message: 'كلمة المرور طويلة جدًا' })
  password!: string;
}
