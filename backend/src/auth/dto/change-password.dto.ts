import { IsString, Matches, MinLength } from 'class-validator';

export class ChangePasswordDto {
  @IsString()
  @MinLength(1, { message: 'Current password is required' })
  current_password!: string;

  @IsString()
  @MinLength(8, { message: 'New password must be at least 8 characters' })
  @Matches(/[A-Z]/, { message: 'New password must include an uppercase letter' })
  @Matches(/[a-z]/, { message: 'New password must include a lowercase letter' })
  @Matches(/[0-9]/, { message: 'New password must include a digit' })
  new_password!: string;
}
