import { Transform } from 'class-transformer';
import { IsBooleanString, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { ADMIN_ACTIONS } from '@wizzapp/shared';
import type { AdminAction } from '@wizzapp/shared';
import { IsIn } from 'class-validator';

/** Shared by the two list endpoints: one free-text term over name and email. */
export class SearchQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(120, { message: 'البحث طويل جدًا' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  search?: string;
}

export class ListCoachesQueryDto extends SearchQueryDto {
  /** `true` asks for the suspended coaches instead of the live ones. */
  @IsOptional()
  @IsBooleanString({ message: 'قيمة غير صالحة' })
  deactivated?: string;
}

export class ListTraineesQueryDto extends SearchQueryDto {
  /** Narrows to one coach's roster. */
  @IsOptional()
  @IsUUID('4', { message: 'المدرب غير صالح' })
  coachId?: string;

  /** Left out, both archived and active trainees are listed. */
  @IsOptional()
  @IsBooleanString({ message: 'قيمة غير صالحة' })
  archived?: string;
}

export class ListAuditQueryDto {
  @IsOptional()
  @IsIn(ADMIN_ACTIONS as readonly string[], { message: 'نوع الإجراء غير معروف' })
  action?: AdminAction;

  /** One account's history, which is what a coach's own page shows. */
  @IsOptional()
  @IsUUID('4', { message: 'المعرّف غير صالح' })
  targetId?: string;
}
