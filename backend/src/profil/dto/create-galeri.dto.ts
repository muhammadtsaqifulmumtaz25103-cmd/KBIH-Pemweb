import { IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateGaleriDto {
  @ApiProperty({ example: 'https://contoh.com/foto-manasik.jpg' })
  @IsString()
  urlGambar: string;

  @ApiProperty({ example: 'Praktik tawaf di miniatur Ka\'bah', required: false })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  keterangan?: string;
}
