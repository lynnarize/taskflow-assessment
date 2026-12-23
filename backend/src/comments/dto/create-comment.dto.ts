import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class CreateCommentDto {
  @ApiProperty({ example: 'Finished the API endpoint, ready for review.' })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  content: string;
}
