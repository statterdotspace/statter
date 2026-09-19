import { fireEvent, render, screen } from '@testing-library/react';
import { SearchFilters } from './search-filters';
import { createSortFilter, createdAtSortOptions, nameSortOptions } from './sort-filter';

describe('SearchFilters', () => {
  it('updates search and notifies the caller to reset pagination', () => {
    const onSearch = jest.fn();
    const onChange = jest.fn();
    render(
      <SearchFilters
        search={{
          value: '',
          label: 'Search projects',
          placeholder: 'Search projects...',
          onChange: onSearch,
        }}
        onChange={onChange}
      />
    );
    fireEvent.change(screen.getByRole('textbox', { name: 'Search projects' }), {
      target: { value: 'API' },
    });
    expect(onSearch).toHaveBeenCalledWith('API');
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('renders accessible filters and the current sort label', () => {
    render(
      <SearchFilters
        fields={[
          {
            id: 'status',
            label: 'Status',
            value: 'all',
            items: { all: 'All statuses', open: 'Open' },
            onChange: jest.fn(),
            disabled: true,
          },
          createSortFilter({
            sortBy: 'createdAt',
            sortOrder: 'DESC',
            options: createdAtSortOptions,
            onChange: jest.fn(),
          }),
        ]}
      />
    );
    expect(screen.getByRole('combobox', { name: 'Status' })).toBeDisabled();
    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveTextContent('All statuses');
    expect(screen.getByRole('combobox', { name: 'Sort by' })).toHaveTextContent('Newest');
  });

  it('changes field and direction together for alphabetical sorting', () => {
    const onChange = jest.fn();
    const filter = createSortFilter({
      sortBy: 'createdAt',
      sortOrder: 'DESC',
      options: [...createdAtSortOptions, ...nameSortOptions],
      onChange,
    });
    filter.onChange('name:ASC');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith({ sortBy: 'name', sortOrder: 'ASC' });
  });

  it('ignores unknown sort choices', () => {
    const onChange = jest.fn();
    const filter = createSortFilter({
      sortBy: 'createdAt',
      sortOrder: 'DESC',
      options: createdAtSortOptions,
      onChange,
    });
    filter.onChange('invalid');
    expect(onChange).not.toHaveBeenCalled();
    filter.onChange('createdAt:ASC');
    expect(onChange).toHaveBeenCalledWith({ sortBy: 'createdAt', sortOrder: 'ASC' });
  });
});
