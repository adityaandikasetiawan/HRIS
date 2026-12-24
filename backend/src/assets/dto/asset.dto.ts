import { Type } from 'class-transformer';
import {
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

const ASSET_CATEGORIES = ['LAPTOP', 'MONITOR', 'MOBILE', 'VEHICLE', 'FURNITURE', 'OTHER'] as const;
const ASSET_CONDITIONS = ['NEW', 'GOOD', 'FAIR', 'DAMAGED'] as const;
const ASSET_STATUSES = ['AVAILABLE', 'ASSIGNED', 'MAINTENANCE', 'RETIRED'] as const;

export class CreateAssetDto {
  @IsString()
  @MinLength(2)
  @MaxLength(50)
  asset_code!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(150)
  asset_name!: string;

  @IsIn(ASSET_CATEGORIES)
  category!: (typeof ASSET_CATEGORIES)[number];

  @IsOptional()
  @IsString()
  @MaxLength(100)
  serial_number?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  brand_model?: string | null;

  @IsOptional()
  @IsString()
  purchase_date?: string | null;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  purchase_value!: number;

  @IsIn(ASSET_CONDITIONS)
  condition!: (typeof ASSET_CONDITIONS)[number];

  @IsOptional()
  @IsString()
  notes?: string | null;
}

export class UpdateAssetDto {
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  asset_name!: string;

  @IsIn(ASSET_CATEGORIES)
  category!: (typeof ASSET_CATEGORIES)[number];

  @IsOptional()
  @IsString()
  @MaxLength(100)
  serial_number?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  brand_model?: string | null;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  purchase_value!: number;

  @IsIn(ASSET_CONDITIONS)
  condition!: (typeof ASSET_CONDITIONS)[number];

  @IsIn(ASSET_STATUSES)
  status!: (typeof ASSET_STATUSES)[number];

  @IsOptional()
  @IsString()
  notes?: string | null;
}

export class AssignAssetDto {
  @IsUUID()
  employee_id!: string;

  @IsOptional()
  @IsString()
  assigned_date?: string | null;

  @IsOptional()
  @IsString()
  notes?: string | null;
}

export class ReturnAssetDto {
  @IsIn(ASSET_CONDITIONS)
  condition!: (typeof ASSET_CONDITIONS)[number];

  @IsOptional()
  @IsString()
  notes?: string | null;
}
