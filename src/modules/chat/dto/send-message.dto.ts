import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty } from 'class-validator';

export class SendMessageDto {
  @ApiProperty({ example: 'Build a contact dashboard with search' })
  @IsString()
  @IsNotEmpty()
  message: string;
}
