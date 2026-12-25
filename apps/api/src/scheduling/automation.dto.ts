import { IsISO8601, IsIn, IsInt, Min } from 'class-validator';
import { GenerateDto } from '../rundowns/rundowns.dto';
export class RescheduleDto extends GenerateDto {
  @IsISO8601({ strict: true }) not_before!: string;
}
export class PreparationDto {
  @IsIn(['wedding','general']) template!: 'wedding' | 'general';
}
export class ApplyPreparationDto extends PreparationDto {
  @IsInt() @Min(0) expected_revision!: number;
}
