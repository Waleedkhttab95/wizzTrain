import { Transform } from 'class-transformer';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

/**
 * `POST /admin/coaches` — registering a coach.
 *
 * Note what is not here: a password. There is no optional one either, as
 * `CreateClientDto` has for the seed's benefit. An admin registering a coach
 * must not be able to choose that coach's password even if they want to — the
 * account comes with a one-time link instead, and the coach sets their own.
 */
export class CreateCoachDto {
  @IsString({ message: 'الاسم مطلوب' })
  @MinLength(2, { message: 'الاسم يجب ألا يقل عن حرفين' })
  @MaxLength(120, { message: 'الاسم طويل جدًا' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  name!: string;

  @IsEmail({}, { message: 'صيغة البريد الإلكتروني غير صحيحة' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  email!: string;
}
