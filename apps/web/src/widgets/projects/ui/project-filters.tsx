'use client';

import {
  SearchFilters,
  createSortFilter,
  createdAtSortOptions,
  updatedAtSortOptions,
  nameSortOptions,
  type SortOption,
} from '@/shared/ui/search-filters';
import type { ProjectListQuery } from '@/entities/project';

const sortOptions = [
  ...createdAtSortOptions,
  ...updatedAtSortOptions,
  ...nameSortOptions,
] as const satisfies readonly SortOption<NonNullable<ProjectListQuery['sortBy']>>[];

interface ProjectFiltersProps {
  search: string;
  onSearchChange: (value: string) => void;
  sortBy: NonNullable<ProjectListQuery['sortBy']>;
  onSortByChange: (value: NonNullable<ProjectListQuery['sortBy']>) => void;
  sortOrder: NonNullable<ProjectListQuery['sortOrder']>;
  onSortOrderChange: (value: NonNullable<ProjectListQuery['sortOrder']>) => void;
}

const ProjectFilters = ({
  search,
  onSearchChange,
  sortBy,
  onSortByChange,
  sortOrder,
  onSortOrderChange,
}: ProjectFiltersProps) => {
  return (
    <SearchFilters
      search={{
        value: search,
        onChange: onSearchChange,
        label: 'Search projects',
        placeholder: 'Search projects...',
      }}
      fields={[
        createSortFilter({
          sortBy,
          sortOrder,
          options: sortOptions,
          onChange: (sort) => {
            onSortByChange(sort.sortBy);
            onSortOrderChange(sort.sortOrder);
          },
        }),
      ]}
    />
  );
};

export { ProjectFilters };
