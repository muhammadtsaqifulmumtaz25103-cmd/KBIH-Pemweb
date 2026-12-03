import { IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { StatusKeanggotaan } from '@prisma/client';

export class UpdateStatusDto {
  @ApiProperty({ enum: StatusKeanggotaan, example: 'AKTIF' })
  @IsEnum(StatusKeanggotaan, { message: 'Status keanggotaan tidak valid' })
  status: StatusKeanggotaan;
}
