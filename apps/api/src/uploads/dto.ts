import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export const SITTINGS = ['End of semester', 'CAT', 'Supplementary', 'Other'] as const;

export class ShareDto {
  @IsString() @MinLength(4) @MaxLength(14) unitCode: string;
  @Type(() => Number) @IsInt() @Min(1990) @Max(2100) year: number;
  @IsIn(SITTINGS as unknown as string[]) sitting: string;
  @IsOptional() @IsString() @MaxLength(80) school?: string;
  @IsOptional() @IsString() @MaxLength(150) title?: string;
  // What the student's browser read from page 1 of the paper. Only a hint for the admin.
  @IsOptional() @IsString() @MaxLength(20) detected?: string;
}

export class CheckQuery {
  @IsString() @MinLength(4) @MaxLength(14) unitCode: string;
  @Type(() => Number) @IsInt() @Min(1990) @Max(2100) year: number;
  @IsOptional() @IsString() @MaxLength(60) sitting?: string;
}

export class RejectDto {
  @IsOptional() @IsString() @MaxLength(200) reason?: string;
}
