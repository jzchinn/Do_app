import { groupOfCategory } from '@/data/activities';
import type { PlanView } from '@/lib/fake-backend';

export type WhenFilter = 'Upcoming' | 'Today' | 'Tomorrow' | 'Weekend';
export type SizeFilter = 'small' | 'large';

// Up to 4 people is a small group; a plan that could go past 4 is a large one.
export const SMALL_GROUP_MAX = 4;

export type ExploreFilters = { when: WhenFilter; query: string; categories: readonly string[]; size: SizeFilter | null };

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const addDays = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

// The plan as people first saw it. Suggested changes come later, so Explore shows the original.
export function originalVersion(plan: PlanView) {
  return plan.versions.find(version => version.isOriginal) ?? plan.versions[0];
}

// When the plan starts, as one moment in time.
export function startsAt({ date, time }: { date: Date; time: { hour: number; minute: number } }) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), time.hour, time.minute);
}

// Which days a filter covers: [start, end). "Upcoming" is today plus the next two days;
// "Weekend" is the coming Saturday and Sunday (or what is left of it, if today is part of it).
function dayRange(when: WhenFilter, now: Date) {
  const today = startOfDay(now);
  if (when === 'Today') return [today, addDays(today, 1)] as const;
  if (when === 'Tomorrow') return [addDays(today, 1), addDays(today, 2)] as const;
  if (when === 'Upcoming') return [today, addDays(today, 3)] as const;
  const day = today.getDay();
  const saturday = day === 0 ? addDays(today, -1) : addDays(today, 6 - day);
  return [saturday, addDays(saturday, 2)] as const;
}

// Plans other people posted that haven't matched or started yet, soonest first, narrowed by the filters.
export function exploreResults(plans: readonly PlanView[], filters: ExploreFilters, now: Date) {
  const [from, to] = dayRange(filters.when, now);
  const query = filters.query.trim().toLowerCase();
  return plans
    .filter(plan => !plan.isMine && !plan.match && plan.versions.length > 0)
    .map(plan => ({ plan, version: originalVersion(plan) }))
    .filter(({ plan, version }) => {
      const start = startsAt(version);
      if (start.getTime() < now.getTime() || start < from || start >= to) return false;
      if (filters.categories.length > 0 && !filters.categories.includes(groupOfCategory(plan.category))) return false;
      if (filters.size === 'small' && plan.maxSize > SMALL_GROUP_MAX) return false;
      if (filters.size === 'large' && plan.maxSize <= SMALL_GROUP_MAX) return false;
      if (query === '') return true;
      return [plan.title, plan.category, version.place.name].some(text => text.toLowerCase().includes(query));
    })
    .sort((a, b) => startsAt(a.version).getTime() - startsAt(b.version).getTime());
}

// The next moment the results can change just because time passed: a plan starting, or the day rolling over.
export function nextRefreshAt(plans: readonly PlanView[], now: Date) {
  const midnight = addDays(now, 1).getTime();
  // One millisecond after the start, because a plan still counts at the exact moment it starts.
  const starts = plans
    .filter(plan => plan.versions.length > 0)
    .map(plan => startsAt(originalVersion(plan)).getTime() + 1)
    .filter(time => time > now.getTime());
  return new Date(Math.min(midnight, ...starts));
}
