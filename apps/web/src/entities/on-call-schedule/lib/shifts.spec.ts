import { upcomingOnCallShifts } from './shifts';

const ANCHOR = '2026-12-01T09:00:00Z';

describe('upcomingOnCallShifts', () => {
  it('counts weekly turns from the anchor and wraps around the list', () => {
    const shifts = upcomingOnCallShifts(
      { variant: 'weekly', startsAt: ANCHOR, participantCount: 2 },
      new Date('2026-12-16T12:00:00Z'),
      3
    );
    expect(shifts.map((shift) => shift.participantIndex)).toEqual([0, 1, 0]);
    expect(shifts[0].startsAt.toISOString()).toBe('2026-12-15T09:00:00.000Z');
  });

  it('splits the day between people for follow the sun', () => {
    const [current, next] = upcomingOnCallShifts(
      { variant: 'follow_the_sun', startsAt: ANCHOR, participantCount: 3 },
      new Date('2026-12-01T18:00:00Z'),
      2
    );
    expect(current.participantIndex).toBe(1);
    expect(next.startsAt.toISOString()).toBe('2026-12-02T01:00:00.000Z');
  });

  it('starts with the first person before the anchor and is empty without people', () => {
    const [first] = upcomingOnCallShifts(
      { variant: 'daily', startsAt: ANCHOR, participantCount: 2 },
      new Date('2026-11-20T00:00:00Z'),
      1
    );
    expect(first.participantIndex).toBe(0);
    expect(first.startsAt.toISOString()).toBe('2026-12-01T09:00:00.000Z');
    expect(
      upcomingOnCallShifts(
        { variant: 'daily', startsAt: ANCHOR, participantCount: 0 },
        new Date(),
        1
      )
    ).toEqual([]);
  });
});
