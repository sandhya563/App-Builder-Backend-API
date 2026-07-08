import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty } from 'class-validator';

export class SaveFileDto {
  @ApiProperty({ example: 'src/App.vue' })
  @IsString()
  @IsNotEmpty()
  path: string;

  @ApiProperty({ example: '<template><div>Hello</div></template>' })
  @IsString()
  content: string;
}
