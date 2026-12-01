import { Transform, type TransformFnParams } from 'class-transformer';
import { normalizeWhitespace, uniqueTrimmed, TITLE_LIMIT } from '../card-text.ts';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsInt, IsString, IsNotEmpty, MaxLength, Max, Min } from 'class-validator';

export class ListCardsDto {
  @ApiPropertyOptional({ type: Number, default: 1, minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  page = 1;

  @ApiPropertyOptional({ type: Number, default: 20, minimum: 1, maximum: 100 })
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize = 20;

  @ApiPropertyOptional({ type: String, default: '' })
  @IsString()
  keyword = '';

  @ApiPropertyOptional({ type: String, default: '' })
  @IsString()
  category = '';
}

function text({ value }: TransformFnParams) {
  return typeof value === 'string' ? normalizeWhitespace(value) : value;
}

export class CreateCardDto {
  @ApiProperty({ type: String, description: '规范化后非空，最多 200 字' })
  @Transform(text)
  @IsString()
  @IsNotEmpty({ message: '请填写题目' })
  @MaxLength(TITLE_LIMIT, { message: `标题不能超过 ${TITLE_LIMIT} 字` })
  title!: string;

  @ApiPropertyOptional({ type: String, default: '' })
  @Transform(({ value }: TransformFnParams) =>
    typeof value === 'string' ? normalizeWhitespace(value, { literalNewlines: true }) : value,
  )
  @IsString()
  referenceAnswer = '';

  @ApiPropertyOptional({ type: String, default: '' })
  @Transform(text)
  @IsString()
  category = '';

  @ApiPropertyOptional({ type: [String], default: [] })
  @Transform(({ value }: TransformFnParams) =>
    Array.isArray(value) && value.every((item) => typeof item === 'string') ? uniqueTrimmed(value) : value,
  )
  @IsArray()
  @IsString({ each: true })
  tags: string[] = [];
}
