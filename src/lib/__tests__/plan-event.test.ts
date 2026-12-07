import { describe, expect, it } from '@jest/globals';

import type { PlanView } from '@/lib/fake-backend';
import { savedPlanEvents } from '@/lib/plan-event';

const place = { id: 'p', name: 'Corner Bar', address: '', latitude: 0, longitude: 0 };
const details = (day: number) => ({ date: new Date(2026, 11, day), time: { hour: 19, minute: 0 }, place });

function plan(id: string, day: number, overrides: Partial<PlanView> = {}): PlanView {
  return {
    id, category: 'Drinks', title: `Plan ${id}`, minSize: 2, maxSize: 3, isMine: false, match: null,
    versions: [{ id: 'v', ...details(day), isOriginal: true, suggestedByMe: false, acceptedByMe: false }],
    ...overrides,
  };
}

describe('savedPlanEvents', () => {
  it('returns only saved plans the viewer can see, soonest first', () => {
    const events = savedPlanEvents([plan('1', 9), plan('2', 7), plan('3', 8)], new Set(['1', '2', 'hidden']), 'alex');
    expect(events.map(event => event.id)).toEqual(['2', '1']);
    expect(events[0].status).toBe('unresolved');
  });

  it('shows a matched plan as confirmed, with its attendees', () => {
    const match = { details: details(10), attendees: [{ id: 'alex', name: 'Alex' }, { id: 'ben', name: 'Ben' }] };
    const [event] = savedPlanEvents([plan('1', 9, { versions: [], match })], new Set(['1']), 'alex');
    expect(event).toMatchObject({ status: 'confirmed', attendees: ['You', 'Ben'], day: 'Thu, Dec 10' });
  });
});
