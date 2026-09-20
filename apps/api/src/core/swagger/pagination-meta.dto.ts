import { ApiProperty } from '@nestjs/swagger';

/** Pagination envelope returned by every list endpoint (see `toPaginatedDto`). */
export class PaginationMetaDto {
  /** Current page number (1-based). */
  @ApiProperty({ example: 1 })
  page!: number;

  /** Number of items requested per page. */
  @ApiProperty({ example: 10 })
  perPage!: number;

  /** Total number of items matching the query across all pages. */
  @ApiProperty({ example: 42 })
  total!: number;

  /** Total number of pages available for the current page size. */
  @ApiProperty({ example: 5 })
  totalPages!: number;
}
