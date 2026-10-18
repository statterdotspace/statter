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

  it('draws a chip only for an active field, and clears it on remove', () => {
    const onStatusChange = jest.fn();
    const onChange = jest.fn();
    render(
      <SearchFilters
        onChange={onChange}
        fields={[
          {
            id: 'status',
            label: 'Status',
            value: 'open',
            items: { all: 'All statuses', open: 'Open' },
            onChange: onStatusChange,
          },
          {
            id: 'severity',
            label: 'Severity',
            value: 'all',
            items: { all: 'All severities', high: 'High' },
            onChange: jest.fn(),
          },
        ]}
      />
    );

    // The active field prints a chip; the untouched one (value === 'all') does not.
    expect(screen.getByText('Status')).toBeInTheDocument();
    expect(screen.getByText('Open')).toBeInTheDocument();
    expect(screen.queryByText('Severity')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Remove Status filter' }));
    expect(onStatusChange).toHaveBeenCalledWith('all');
    expect(onChange).toHaveBeenCalledTimes(1);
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
