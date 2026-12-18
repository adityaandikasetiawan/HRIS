import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import type { DataScope } from '../../auth/auth.types';

export class CreateUserDto {
  @IsEmail({}, { message: 'Valid email is required' })
  email!: string;

  @IsString()
  @MinLength(2, { message: 'Full name must be at least 2 characters' })
  full_name!: string;

  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters' })
  @Matches(/[A-Z]/, { message: 'Password must include an uppercase letter' })
  @Matches(/[a-z]/, { message: 'Password must include a lowercase letter' })
  @Matches(/[0-9]/, { message: 'Password must include a digit' })
  password!: string;

  @IsArray()
  @IsString({ each: true })
  role_ids!: string[];
}

export class UpdateUserDto {
  @IsEmail({}, { message: 'Valid email is required' })
  email!: string;

  @IsString()
  @MinLength(2, { message: 'Full name must be at least 2 characters' })
  full_name!: string;

  @IsArray()
  @IsString({ each: true })
  role_ids!: string[];
}

export class UpdateUserStatusDto {
  @IsBoolean()
  is_active!: boolean;
}

export class CreateRoleDto {
  @IsString()
  @MinLength(2, { message: 'Role code is required' })
  code!: string;

  @IsString()
  @MinLength(2, { message: 'Role name is required' })
  name!: string;

  @IsOptional()
  @IsString()
  description?: string | null;
}

export class UpdateRoleDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  code?: string;

  @IsString()
  @MinLength(2, { message: 'Role name is required' })
  name!: string;

  @IsOptional()
  @IsString()
  description?: string | null;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}

export class RolePermissionAssignmentDto {
  @IsUUID()
  permission_id!: string;

  @IsIn(['ALL', 'DEPARTMENT', 'TEAM', 'OWN', 'ASSIGNED'])
  data_scope!: DataScope;
}

export class AssignRolePermissionsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RolePermissionAssignmentDto)
  permissions!: RolePermissionAssignmentDto[];
}
