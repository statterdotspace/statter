import type { FilterField, SortOption, SortValue } from './types';

interface SortFilterConfig<Field extends string> extends SortValue<Field> {
  options: readonly SortOption<Field>[];
  onChange: (value: SortValue<Field>) => void;
}

/** Present the API's field and direction as a single filter choice. */
export const createSortFilter = <Field extends string>({
  sortBy,
  sortOrder,
  options,
  onChange,
}: SortFilterConfig<Field>): FilterField => ({
  id: 'sort',
  label: 'Sort by',
  value: `${sortBy}:${sortOrder}`,
  items: Object.fromEntries(
    options.map((option) => [`${option.sortBy}:${option.sortOrder}`, option.label])
  ),
  onChange: (value) => {
    const option = options.find((item) => `${item.sortBy}:${item.sortOrder}` === value);
    if (option) onChange({ sortBy: option.sortBy, sortOrder: option.sortOrder });
  },
});

export const createdAtSortOptions = [
  { sortBy: 'createdAt', sortOrder: 'DESC', label: 'Newest' },
  { sortBy: 'createdAt', sortOrder: 'ASC', label: 'Oldest' },
] as const satisfies readonly SortOption[];

export const updatedAtSortOptions = [
  { sortBy: 'updatedAt', sortOrder: 'DESC', label: 'Recently updated' },
  { sortBy: 'updatedAt', sortOrder: 'ASC', label: 'Least recently updated' },
] as const satisfies readonly SortOption[];

export const nameSortOptions = [
  { sortBy: 'name', sortOrder: 'ASC', label: 'Name A–Z' },
  { sortBy: 'name', sortOrder: 'DESC', label: 'Name Z–A' },
] as const satisfies readonly SortOption[];
