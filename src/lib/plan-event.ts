import { images } from '@/constants/images';
import type { DemoEvent } from '@/data/demo-events';
import { originalVersion, startsAt } from '@/lib/explore';
import type { PlanView } from '@/lib/fake-backend';
import type { UserId } from '@/types/matching';
import { formatDate, formatSize, formatTime } from '@/types/plan';

function describeSize(minSize: number, maxSize: number) {
  return minSize === maxSize ? `${formatSize(maxSize)} people` : `${formatSize(minSize)}–${formatSize(maxSize)} people`;
}

// The matched time and place once a plan is set, otherwise the original ones.
const detailsOf = (plan: PlanView) => plan.match?.details ?? originalVersion(plan);

// A backend plan as an event card. Names appear only once matched, which the backend enforces.
export function planToEvent(plan: PlanView, viewer: UserId): DemoEvent {
  const details = detailsOf(plan);
  const base = {
    id: plan.id,
    title: plan.title,
    day: formatDate(details.date),
    time: formatTime(details.time),
    location: details.place.name,
    groupSize: describeSize(plan.minSize, plan.maxSize),
    image: images.loginBgTexture,
    initiallySaved: false,
  };
  if (!plan.match) return { ...base, status: 'unresolved' };
  return { ...base, status: 'confirmed', attendees: plan.match.attendees.map(person => (person.id === viewer ? 'You' : person.name)) };
}

// The saved plans this person can still see, soonest first.
export function savedPlanEvents(plans: readonly PlanView[], savedIds: ReadonlySet<string>, viewer: UserId) {
  return plans
    .filter(plan => savedIds.has(plan.id))
    .sort((a, b) => startsAt(detailsOf(a)).getTime() - startsAt(detailsOf(b)).getTime())
    .map(plan => planToEvent(plan, viewer));
}
