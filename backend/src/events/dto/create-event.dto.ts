import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateEventDto {
  @ApiProperty({ example: 'task_created' })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  eventName: string;

  @ApiProperty({ example: '/tasks' })
  @IsString()
  @MinLength(1)
  @MaxLength(300)
  path: string;

  @ApiPropertyOptional({ example: { taskId: 4, priority: 'HIGH' } })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, any>;
}
