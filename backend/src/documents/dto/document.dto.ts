import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  MinLength,
} from 'class-validator';

export const DOCUMENT_CLASSIFICATIONS = ['UMUM', 'TERBATAS', 'RAHASIA'] as const;
export const LETTER_TEMPLATE_CATEGORIES = [
  'SK',
  'CONTRACT',
  'CERTIFICATE',
  'WARNING',
  'OTHER',
] as const;

export class CreateDocumentCategoryDto {
  @IsString()
  @MinLength(1)
  code!: string;

  @IsString()
  @MinLength(1)
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsIn(DOCUMENT_CLASSIFICATIONS)
  default_classification?: (typeof DOCUMENT_CLASSIFICATIONS)[number];

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  retention_years?: number;

  @IsOptional()
  @IsBoolean()
  requires_expiry?: boolean;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allowed_mime_types?: string[];
}

export class UpdateDocumentCategoryDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsIn(DOCUMENT_CLASSIFICATIONS)
  default_classification?: (typeof DOCUMENT_CLASSIFICATIONS)[number];

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  retention_years?: number;

  @IsOptional()
  @IsBoolean()
  requires_expiry?: boolean;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allowed_mime_types?: string[];

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}

export class CreateLetterTemplateDto {
  @IsString()
  @MinLength(1)
  code!: string;

  @IsString()
  @MinLength(1)
  name!: string;

  @IsOptional()
  @IsIn(LETTER_TEMPLATE_CATEGORIES)
  category?: (typeof LETTER_TEMPLATE_CATEGORIES)[number];

  @IsOptional()
  @IsString()
  description?: string;

  @IsString()
  @MinLength(1)
  body_template!: string;

  @IsOptional()
  @IsString()
  change_note?: string;
}

export class UpdateLetterTemplateDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;

  @IsOptional()
  @IsIn(LETTER_TEMPLATE_CATEGORIES)
  category?: (typeof LETTER_TEMPLATE_CATEGORIES)[number];

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  body_template?: string;

  @IsOptional()
  @IsString()
  change_note?: string;

  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}

export class GenerateLetterDto {
  @IsUUID()
  template_id!: string;

  @IsUUID()
  employee_id!: string;

  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  effective_date?: string | null;

  @IsOptional()
  @IsIn(DOCUMENT_CLASSIFICATIONS)
  classification?: (typeof DOCUMENT_CLASSIFICATIONS)[number];

  @IsOptional()
  @IsObject()
  custom_values?: Record<string, string>;
}

export class UploadManagedDocumentDto {
  @IsUUID()
  employee_id!: string;

  @IsUUID()
  category_id!: string;

  @IsString()
  @MinLength(1)
  title!: string;

  @IsString()
  @MinLength(1)
  file_name!: string;

  @IsOptional()
  @IsString()
  mime_type?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  file_size_bytes?: number;

  @IsOptional()
  @IsString()
  content_signature_hex?: string;

  @IsOptional()
  @IsIn(DOCUMENT_CLASSIFICATIONS)
  classification?: (typeof DOCUMENT_CLASSIFICATIONS)[number];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allowed_roles?: string[];

  @IsOptional()
  @IsString()
  issue_date?: string | null;

  @IsOptional()
  @IsString()
  expiry_date?: string | null;

  @IsOptional()
  @IsBoolean()
  simulate_malware?: boolean;
}
