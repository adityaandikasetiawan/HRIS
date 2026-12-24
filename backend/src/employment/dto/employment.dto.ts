import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  MinLength,
} from 'class-validator';

export const CONTRACT_CATEGORIES = [
  'PKWT',
  'PKWTT',
  'PROBATION',
  'INTERNSHIP',
  'OUTSOURCE',
] as const;

export const EMPLOYMENT_TRANSACTION_TYPES = [
  'MUTATION',
  'PROMOTION',
  'DEMOTION',
  'STATUS_CHANGE',
  'RENEWAL',
] as const;

export const EMPLOYMENT_STATUSES = [
  'ACTIVE',
  'PROBATION',
  'RESIGNED',
  'TERMINATED',
  'SUSPENDED',
] as const;

export const DECISION_LETTER_TYPES = [
  'CONTRACT',
  'RENEWAL',
  'MUTATION',
  'PROMOTION',
  'DEMOTION',
  'STATUS_CHANGE',
] as const;

export class CreateContractPolicyDto {
  @IsOptional()
  @IsString()
  version?: string;

  @IsOptional()
  @IsString()
  effective_date?: string;

  @IsArray()
  rules!: Array<{
    contract_type: (typeof CONTRACT_CATEGORIES)[number];
    max_duration_months: number | null;
    max_extensions: number | null;
    probation_max_months: number | null;
    enforcement_mode: 'BLOCK' | 'WARN';
    notes: string;
  }>;

  @IsArray()
  regulatory_parameters!: Array<{
    key: string;
    label: string;
    regulation_ref: string;
    value: string;
    status: string;
    updated_at?: string;
  }>;
}

export class CreateContractDto {
  @IsUUID()
  employee_id!: string;

  @IsIn(CONTRACT_CATEGORIES)
  contract_type!: (typeof CONTRACT_CATEGORIES)[number];

  @IsString()
  @MinLength(1)
  start_date!: string;

  @IsOptional()
  @IsString()
  end_date?: string | null;

  @IsOptional()
  @IsString()
  probation_end_date?: string | null;

  @IsOptional()
  @IsString()
  notes?: string | null;

  @IsOptional()
  @IsBoolean()
  acknowledge_warnings?: boolean;
}

export class RenewContractDto {
  @IsIn(CONTRACT_CATEGORIES)
  contract_type!: (typeof CONTRACT_CATEGORIES)[number];

  @IsString()
  @MinLength(1)
  start_date!: string;

  @IsOptional()
  @IsString()
  end_date?: string | null;

  @IsOptional()
  @IsString()
  probation_end_date?: string | null;

  @IsOptional()
  @IsString()
  notes?: string | null;

  @IsOptional()
  @IsBoolean()
  acknowledge_warnings?: boolean;
}

export class RemindContractDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  days_tier?: number;
}

export class UpdateReminderConfigDto {
  @IsArray()
  tiers!: Array<{
    days_before: number;
    label: string;
    channels: Array<'EMAIL' | 'IN_APP' | 'WHATSAPP'>;
    recipients: Array<'HR_ADMIN' | 'DIRECT_MANAGER' | 'EMPLOYEE'>;
    enabled: boolean;
  }>;
}

export class CreateEmploymentTransactionDto {
  @IsUUID()
  employee_id!: string;

  @IsIn(EMPLOYMENT_TRANSACTION_TYPES)
  transaction_type!: (typeof EMPLOYMENT_TRANSACTION_TYPES)[number];

  @IsString()
  @MinLength(1)
  effective_date!: string;

  @IsUUID()
  new_branch_id!: string;

  @IsUUID()
  new_department_id!: string;

  @IsUUID()
  new_position_id!: string;

  @IsUUID()
  new_job_level_id!: string;

  @IsIn(EMPLOYMENT_STATUSES)
  new_employment_status!: (typeof EMPLOYMENT_STATUSES)[number];

  @IsString()
  @MinLength(1)
  reason!: string;
}

export class ProcessTransactionDecisionDto {
  @IsIn(['APPROVED', 'REJECTED'])
  decision!: 'APPROVED' | 'REJECTED';

  @IsOptional()
  @IsString()
  decision_notes?: string;
}

export class UpdateDecisionLetterFormatDto {
  @IsString()
  @MinLength(1)
  pattern!: string;
}

export class IssueDecisionLetterDto {
  @IsUUID()
  employee_id!: string;

  @IsIn(DECISION_LETTER_TYPES)
  letter_type!: (typeof DECISION_LETTER_TYPES)[number];

  @IsString()
  @MinLength(1)
  title!: string;

  @IsOptional()
  @IsString()
  source_reference?: string;

  @IsString()
  @MinLength(1)
  effective_date!: string;

  @IsString()
  @MinLength(1)
  signatory_name!: string;

  @IsString()
  @MinLength(1)
  signatory_title!: string;

  @IsString()
  @MinLength(1)
  summary!: string;
}
