import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  MinLength,
} from 'class-validator';

export const HOLIDAY_TYPES = ['NATIONAL', 'JOINT_LEAVE', 'COMPANY'] as const;
export const WORKDAY_PATTERNS = ['MON_FRI', 'MON_SAT', 'SHIFT_ROTATION', 'CUSTOM'] as const;

export class UpsertShiftDefinitionDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  code?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  start_time?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  end_time?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  break_minutes?: number;

  @IsOptional()
  @IsBoolean()
  is_overnight?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  grace_period_minutes?: number;

  @IsOptional()
  @IsString()
  color?: string;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;

  @IsOptional()
  @IsString()
  description?: string | null;
}

export class UpdateShiftPolicyDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(4)
  @Max(24)
  max_consecutive_hours?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(14)
  max_consecutive_days?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(4)
  @Max(24)
  min_rest_hours_between_shifts?: number;
}

export class AssignRosterDto {
  @IsUUID()
  employee_id!: string;

  @IsUUID()
  shift_id!: string;

  @IsString()
  @MinLength(1)
  work_date!: string;

  @IsOptional()
  @IsString()
  notes?: string | null;

  @IsOptional()
  @IsBoolean()
  acknowledge_warning?: boolean;
}

export class CreateShiftSwapDto {
  @IsUUID()
  requester_roster_id!: string;

  @IsUUID()
  target_roster_id!: string;

  @IsString()
  @MinLength(1)
  reason!: string;
}

export class ProcessShiftSwapDecisionDto {
  @IsIn(['APPROVED', 'REJECTED'])
  decision!: 'APPROVED' | 'REJECTED';

  @IsOptional()
  @IsString()
  review_notes?: string;
}

export class CreateHolidayDto {
  @IsString()
  @MinLength(1)
  date!: string;

  @IsString()
  @MinLength(1)
  name!: string;

  @IsOptional()
  @IsIn(HOLIDAY_TYPES)
  type?: (typeof HOLIDAY_TYPES)[number];

  @IsOptional()
  @IsBoolean()
  applies_to_leave?: boolean;

  @IsOptional()
  @IsBoolean()
  applies_to_overtime?: boolean;

  @IsOptional()
  @IsBoolean()
  applies_to_workday?: boolean;

  @IsOptional()
  @IsString()
  description?: string | null;
}

export class UpdateWorkdayRulesDto {
  @IsOptional()
  @IsIn(WORKDAY_PATTERNS)
  pattern?: (typeof WORKDAY_PATTERNS)[number];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  working_days?: string[];

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(24)
  standard_hours_per_day?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(10)
  holiday_overtime_multiplier?: number;

  @IsOptional()
  @IsBoolean()
  exclude_holidays_from_leave?: boolean;
}
