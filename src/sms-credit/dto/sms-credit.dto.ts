import { IsInt, IsNotEmpty, IsOptional, IsString, Max, Min } from 'class-validator';

export class AdminAllocationDto {
  @IsInt()
  @Min(1)
  @Max(1000000)
  credits: number;

  @IsString()
  @IsNotEmpty()
  reason: string;
}

export class SmsCreditConsumeDto {
  @IsString()
  @IsNotEmpty()
  eventReference: string;
}

export class SmsCreditLedgerDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
