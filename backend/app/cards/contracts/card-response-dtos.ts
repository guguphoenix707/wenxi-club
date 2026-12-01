import { SuccessEnvelopeDto } from '../../api/response-docs.ts';
import { ApiProperty } from '@nestjs/swagger';
import type { CardList, CardListItem } from './list-cards.ts';
import type { CardRecord } from '../cards-repository.ts';

class CardSummaryDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String }) title!: string;
  @ApiProperty({ type: String, nullable: true }) category!: string | null;
  @ApiProperty({ type: [String] }) tags!: string[];
}
export class CardListItemDto extends CardSummaryDto implements CardListItem {
  @ApiProperty({ enum: ['new', 'learning', 'review', 'relearning'] }) stage!: CardListItem['stage'];
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) nextReviewAt!: string | null;
}
export class CardListDataDto implements CardList {
  @ApiProperty({ type: [CardListItemDto] }) items!: CardListItemDto[];
  @ApiProperty({ type: Number }) page!: number;
  @ApiProperty({ type: Number }) pageSize!: number;
  @ApiProperty({ type: Number }) total!: number;
}
export class CreatedCardDataDto extends CardSummaryDto implements CardRecord {
  @ApiProperty({ type: String }) referenceAnswer!: string;
  @ApiProperty({ type: Number }) version!: number;
}

export class CardListResponseDto extends SuccessEnvelopeDto {
  @ApiProperty({ type: CardListDataDto }) data!: CardListDataDto;
}
export class CreatedCardResponseDto extends SuccessEnvelopeDto {
  @ApiProperty({ type: CreatedCardDataDto }) data!: CreatedCardDataDto;
}
