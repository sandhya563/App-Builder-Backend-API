import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional } from 'class-validator';

export class CreateProjectDto {
  @ApiProperty({ example: 'Contact Dashboard' })
  @IsString()
  name: string;

  @ApiProperty({
    example: 'A dashboard showing HighLevel contacts',
    required: false,
  })
  @IsString()
  @IsOptional()
  description?: string;
}
