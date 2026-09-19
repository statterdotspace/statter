import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ListStatusPageIncidentsQueryDto } from './incident.dto';

describe('ListStatusPageIncidentsQueryDto', () => {
  it('accepts combined filters, sorting and numeric pagination from URL parameters', async () => {
    const query = plainToInstance(ListStatusPageIncidentsQueryDto, {
      page: '2', perPage: '10', search: 'API', status: 'open', impact: 'minor',
      sortBy: 'title', sortOrder: 'ASC',
    });
    expect(await validate(query)).toHaveLength(0);
    expect(query.page).toBe(2);
    expect(query.perPage).toBe(10);
  });

  it.each([
    { status: 'invalid' }, { impact: 'invalid' }, { sortBy: 'unknownColumn' },
    { sortOrder: 'invalid' }, { page: '0' }, { perPage: '101' },
  ])('rejects unsupported query values: %j', async (params) => {
    expect((await validate(plainToInstance(ListStatusPageIncidentsQueryDto, params))).length)
      .toBeGreaterThan(0);
  });
});
