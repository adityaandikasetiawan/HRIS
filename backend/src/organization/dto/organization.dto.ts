import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, IsString, IsUUID, Min, MinLength } from 'class-validator';

export class UpsertBranchDto {
  @IsString()
  @MinLength(1, { message: 'Branch code is required' })
  branch_code!: string;

  @IsString()
  @MinLength(2, { message: 'Branch name is required' })
  branch_name!: string;

  @IsOptional()
  @IsString()
  address?: string | null;

  @IsOptional()
  @IsString()
  city?: string | null;

  @IsOptional()
  @IsString()
  province?: string | null;

  @IsUUID(undefined, { message: 'Division is required' })
  division_id!: string;

  @IsOptional()
  @IsUUID()
  head_of_branch_id?: string | null;
}

export class UpsertDepartmentDto {
  @IsString()
  @MinLength(1, { message: 'Department code is required' })
  department_code!: string;

  @IsString()
  @MinLength(2, { message: 'Department name is required' })
  department_name!: string;

  @IsOptional()
  @IsString()
  description?: string | null;

  @IsOptional()
  @IsUUID()
  head_of_department_id?: string | null;
}

export class UpsertDivisionDto {
  @IsUUID()
  department_id!: string;

  @IsString()
  @MinLength(1, { message: 'Division code is required' })
  division_code!: string;

  @IsString()
  @MinLength(2, { message: 'Division name is required' })
  division_name!: string;

  @IsOptional()
  @IsString()
  description?: string | null;

  @IsOptional()
  @IsUUID()
  head_of_division_id?: string | null;
}

export class UpsertJobLevelDto {
  @IsString()
  @MinLength(1, { message: 'Level code is required' })
  level_code!: string;

  @IsString()
  @MinLength(2, { message: 'Level name is required' })
  level_name!: string;

  @IsOptional()
  @IsString()
  description?: string | null;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  sort_order!: number;
}

export class UpsertPositionDto {
  @IsString()
  @MinLength(1, { message: 'Position code is required' })
  position_code!: string;

  @IsString()
  @MinLength(2, { message: 'Position name is required' })
  position_name!: string;

  @IsUUID()
  job_level_id!: string;

  @IsOptional()
  @IsString()
  description?: string | null;

  @IsOptional()
  @IsUUID()
  head_of_division_id?: string | null;
}

export class UpdateOrgStatusDto {
  @IsBoolean()
  is_active!: boolean;
}
