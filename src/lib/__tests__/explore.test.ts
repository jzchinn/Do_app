import { describe, expect, it } from '@jest/globals';

import { exploreResults, nextRefreshAt, type ExploreFilters } from '@/lib/explore';
import type { PlanView } from '@/lib/fake-backend';

const place = { id: 'p', name: 'Corner Bar', address: '', latitude: 0, longitude: 0 };
// Tuesday 2026-12-01, noon.
const now = new Date(2026, 11, 1, 12, 0);

function plan(id: string, date: Date, overrides: Partial<PlanView> = {}): PlanView {
  return {
    id, category: 'Drinks', title: `Plan ${id}`, minSize: 3, maxSize: 3, isMine: false, match: null,
    versions: [{ id: 'v', date, time: { hour: 19, minute: 0 }, place, isOriginal: true, suggestedByMe: false, acceptedByMe: false }],
    ...overrides,
  };
}

const base: ExploreFilters = { when: 'Upcoming', query: '', categories: [], size: null };
const ids = (plans: PlanView[], filters: ExploreFilters = base) => exploreResults(plans, filters, now).map(result => result.plan.id);

describe('exploreResults', () => {
  const today = plan('today', new Date(2026, 11, 1));
  const tomorrow = plan('tomorrow', new Date(2026, 11, 2));
  const later = plan('later', new Date(2026, 11, 4));
  const saturday = plan('sat', new Date(2026, 11, 5));

  it('orders soonest first and limits Upcoming to the next 3 days', () => {
    expect(ids([later, tomorrow, today, saturday])).toEqual(['today', 'tomorrow']);
  });

  it('filters by day', () => {
    expect(ids([today, tomorrow, saturday], { ...base, when: 'Today' })).toEqual(['today']);
    expect(ids([today, tomorrow, saturday], { ...base, when: 'Tomorrow' })).toEqual(['tomorrow']);
    expect(ids([today, tomorrow, saturday], { ...base, when: 'Weekend' })).toEqual(['sat']);
  });

  it('hides own, matched and already-started plans', () => {
    const earlier = plan('earlier', new Date(2026, 11, 1), { versions: [{ ...today.versions[0], time: { hour: 9, minute: 0 } }] });
    expect(ids([plan('mine', new Date(2026, 11, 1), { isMine: true }), earlier])).toEqual([]);
  });

  it('matches grouped categories, with custom ones under Other', () => {
    const hike = plan('hike', new Date(2026, 11, 1), { category: 'Beach day' });
    const custom = plan('custom', new Date(2026, 11, 1), { category: 'Pottery' });
    expect(ids([today, hike, custom], { ...base, categories: ['Outdoors'] })).toEqual(['hike']);
    expect(ids([today, hike, custom], { ...base, categories: ['Other'] })).toEqual(['custom']);
  });

  it('filters by search, type and group size', () => {
    const dinner = plan('dinner', new Date(2026, 11, 1), { category: 'Dinner', maxSize: 8 });
    expect(ids([today, dinner], { ...base, query: 'dinner' })).toEqual(['dinner']);
    expect(ids([today, dinner], { ...base, categories: ['Drinks'] })).toEqual(['today']);
    expect(ids([today, dinner], { ...base, size: 'large' })).toEqual(['dinner']);
    expect(ids([today, dinner], { ...base, size: 'small' })).toEqual(['today']);
  });
});

describe('nextRefreshAt', () => {
  it('is just after the next plan starts', () => {
    const tonight = plan('tonight', new Date(2026, 11, 1));
    const tomorrow = plan('tomorrow', new Date(2026, 11, 2));
    expect(nextRefreshAt([tomorrow, tonight], now)).toEqual(new Date(2026, 11, 1, 19, 0, 0, 1));
  });

  it('is midnight when no plan starts before then', () => {
    expect(nextRefreshAt([plan('tomorrow', new Date(2026, 11, 2))], now)).toEqual(new Date(2026, 11, 2));
    expect(nextRefreshAt([], now)).toEqual(new Date(2026, 11, 2));
  });
});
