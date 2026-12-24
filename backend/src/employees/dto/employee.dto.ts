import {
  IsArray,
  IsBoolean,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class EmployeeAddressInputDto {
  @IsString()
  address_type!: string;

  @IsString()
  @MinLength(2)
  street_address!: string;

  @IsOptional()
  @IsString()
  city?: string | null;

  @IsOptional()
  @IsString()
  province?: string | null;

  @IsOptional()
  @IsString()
  @Matches(/^\d*$/, { message: 'Postal code must contain digits only' })
  postal_code?: string | null;

  @IsOptional()
  @IsString()
  country?: string | null;

  @IsBoolean()
  is_primary!: boolean;
}

export class EmployeeContactInputDto {
  @IsString()
  contact_type!: string;

  @IsString()
  @MinLength(2)
  contact_name!: string;

  @IsOptional()
  @IsString()
  relationship?: string | null;

  @IsString()
  @MinLength(4)
  @Matches(/^\d+$/, { message: 'Emergency phone must contain digits only' })
  phone_number!: string;

  @IsOptional()
  @IsString()
  email?: string | null;

  @IsBoolean()
  is_primary!: boolean;
}

export class EmployeeFamilyMemberInputDto {
  @IsString()
  @MinLength(2)
  full_name!: string;

  @IsString()
  relationship!: string;

  @IsOptional()
  @IsString()
  date_of_birth?: string | null;

  @IsBoolean()
  is_dependent!: boolean;

  @IsOptional()
  @IsString()
  notes?: string | null;
}

export class UpsertEmployeeDto {
  @IsOptional()
  @IsUUID()
  user_id?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  employee_number?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(150)
  full_name!: string;

  @IsOptional()
  @IsString()
  preferred_name?: string | null;

  @IsOptional()
  @IsString()
  gender?: string | null;

  @IsOptional()
  @IsString()
  place_of_birth?: string | null;

  @IsOptional()
  @IsString()
  date_of_birth?: string | null;

  @IsOptional()
  @IsString()
  marital_status?: string | null;

  @IsOptional()
  @IsString()
  nationality?: string | null;

  @IsOptional()
  @IsString()
  personal_email?: string | null;

  @IsOptional()
  @IsString()
  company_email?: string | null;

  @IsOptional()
  @IsString()
  @Matches(/^\d*$/, { message: 'Phone number must contain digits only' })
  phone_number?: string | null;

  @IsString()
  join_date!: string;

  @IsString()
  employment_type!: string;

  @IsString()
  employment_status!: string;

  @IsUUID()
  branch_id!: string;

  @IsUUID()
  department_id!: string;

  @IsOptional()
  @IsUUID()
  division_id?: string | null;

  @IsUUID()
  position_id!: string;

  @IsUUID()
  job_level_id!: string;

  @IsOptional()
  @IsUUID()
  direct_manager_id?: string | null;

  @IsOptional()
  @IsString()
  contract_start_date?: string | null;

  @IsOptional()
  @IsString()
  contract_end_date?: string | null;

  @IsOptional()
  @IsString()
  probation_end_date?: string | null;

  @IsOptional()
  @IsString()
  @Matches(/^(\d{16})?$/, { message: 'NIK must be exactly 16 digits' })
  nik?: string | null;

  @IsOptional()
  @IsString()
  @Matches(/^\d*$/, { message: 'NPWP must contain digits only' })
  npwp?: string | null;

  @IsOptional()
  @IsString()
  @Matches(/^\d*$/, { message: 'BPJS Kesehatan must contain digits only' })
  bpjs_kesehatan?: string | null;

  @IsOptional()
  @IsString()
  @Matches(/^\d*$/, { message: 'BPJS Ketenagakerjaan must contain digits only' })
  bpjs_ketenagakerjaan?: string | null;

  @IsOptional()
  @IsString()
  bank_name?: string | null;

  @IsOptional()
  @IsString()
  @Matches(/^\d*$/, { message: 'Bank account number must contain digits only' })
  bank_account_number?: string | null;

  @IsOptional()
  @IsString()
  bank_account_holder?: string | null;

  @IsOptional()
  @IsString()
  effective_date?: string | null;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => EmployeeAddressInputDto)
  addresses?: EmployeeAddressInputDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => EmployeeContactInputDto)
  contacts?: EmployeeContactInputDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => EmployeeFamilyMemberInputDto)
  family_members?: EmployeeFamilyMemberInputDto[];

  @IsOptional()
  @IsString()
  change_reason?: string;
}

export class UpdateEmployeeStatusDto {
  @IsBoolean()
  is_active!: boolean;
}

export class BulkImportEmployeesDto {
  @IsOptional()
  @IsString()
  csv_content?: string;

  @IsOptional()
  @IsString()
  file_base64?: string;

  @IsOptional()
  @IsBoolean()
  apply_valid_only?: boolean;
}

export class RejectChangeRequestDto {
  @IsOptional()
  @IsString()
  rejection_reason?: string;
}

export class UpdateEmployeePlacementDto {
  @IsUUID()
  branch_id!: string;

  @IsUUID()
  department_id!: string;

  @IsOptional()
  @IsUUID()
  division_id?: string | null;

  @IsUUID()
  position_id!: string;

  @IsUUID()
  job_level_id!: string;

  @IsOptional()
  @IsUUID()
  direct_manager_id?: string | null;

  @IsOptional()
  @IsString()
  effective_date?: string | null;

  @IsOptional()
  @IsString()
  reason?: string | null;
}
