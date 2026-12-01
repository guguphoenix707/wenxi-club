import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiResponse } from '@nestjs/swagger';

class ErrorDetailDto {
  @ApiProperty({ type: String }) message!: string;
}
export class ErrorResponseDto {
  @ApiProperty({ type: Number }) code!: number;
  @ApiProperty({ type: Object, nullable: true, example: null }) data!: null;
  @ApiProperty({ type: ErrorDetailDto }) err!: ErrorDetailDto;
}
export class SuccessEnvelopeDto {
  @ApiProperty({ type: Number, enum: [0] }) code!: number;
}
export class NullSuccessResponseDto extends SuccessEnvelopeDto {
  @ApiProperty({ type: Object, nullable: true, example: null }) data!: null;
}
export function ApiErrorResponses() {
  return applyDecorators(
    ...[400, 401, 403, 413, 422, 429, 500, 503].map((status) =>
      ApiResponse({ status, type: ErrorResponseDto }),
    ),
  );
}
