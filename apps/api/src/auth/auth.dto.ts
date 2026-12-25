import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty() @IsEmail() @MaxLength(254) email!: string;
  @ApiProperty() @IsString() @MinLength(8) @MaxLength(128) password!: string;
}
export class RegisterDto extends LoginDto {
  @ApiProperty() @IsString() @MinLength(2) @MaxLength(100) display_name!: string;
}
export class EmailDto { @ApiProperty() @IsEmail() @MaxLength(254) email!: string }
export class PasswordDto { @ApiProperty() @IsString() @MinLength(8) @MaxLength(128) password!: string }
export class ProfileDto { @ApiProperty() @IsString() @MinLength(2) @MaxLength(100) display_name!: string }
