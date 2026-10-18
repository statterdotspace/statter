import type { ReactNode } from 'react';

export interface FilterField {
  id: string;
  label: string;
  value: string;
  items: Readonly<Record<string, string>>;
  onChange: (value: string) => void;
  disabled?: boolean;
  /** Optional glyph shown in the filter menu, chip and display row. */
  icon?: ReactNode;
  /**
   * The value that means "no filter". A field whose current value equals this
   * is considered inactive and draws no chip; the chip's remove button resets
   * the field back to it. Defaults to `'all'`.
   */
  emptyValue?: string;
  /** Word joining attribute and value in a chip, e.g. "is". Defaults to `'is'`. */
  operator?: string;
  /**
   * The options are still being fetched. While true, a chip whose value has no
   * label yet draws a skeleton instead of the raw value (e.g. a tag id).
   */
  loading?: boolean;
}

/** The empty (unset) value for a field, defaulting to `'all'`. */
export const fieldEmptyValue = (field: FilterField): string => field.emptyValue ?? 'all';

/** Whether a field currently narrows the list (its value is not the empty one). */
export const isFieldActive = (field: FilterField): boolean =>
  field.value !== fieldEmptyValue(field);

export interface SortValue<Field extends string = string> {
  sortBy: Field;
  sortOrder: 'ASC' | 'DESC';
}

export interface SortOption<Field extends string = string> extends SortValue<Field> {
  label: string;
}
