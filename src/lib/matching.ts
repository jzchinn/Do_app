import type { FriendList } from '@/data/demo-friends';
import type { ListsOf, UserId } from '@/types/matching';

// The smallest group (counting everyone, including yourself) each list is comfortable with.
const smallestGroupFor: Record<FriendList, number> = { oneOnOne: 2, threePlus: 3, fourPlus: 4 };

// Both people must be comfortable with each other at this group size. Missing from a list means "not at all".
export function canBeTogether(listsOf: ListsOf, a: UserId, b: UserId, groupSize: number) {
  const aForB = listsOf(a)[b];
  const bForA = listsOf(b)[a];
  return aForB !== undefined && bForA !== undefined && groupSize >= smallestGroupFor[aForB] && groupSize >= smallestGroupFor[bForA];
}

// Every pair in the group must be comfortable together at this group's size.
export function isCompatibleGroup(listsOf: ListsOf, group: readonly UserId[]) {
  return group.every((a, i) => group.slice(i + 1).every(b => canBeTogether(listsOf, a, b, group.length)));
}

// Who gets to see a plan: only people who could end up at it with the creator.
// Bigger groups only ever loosen the rules, so checking at the largest allowed size is enough.
// This keeps the creator's "not at all" friends from ever seeing the plan.
export function isEligible(listsOf: ListsOf, creator: UserId, viewer: UserId, maxSize: number) {
  return viewer !== creator && canBeTogether(listsOf, creator, viewer, maxSize);
}

type MatchInput = {
  listsOf: ListsOf;
  creator: UserId;
  // Everyone else who accepted this version, earliest first.
  acceptors: readonly UserId[];
  minSize: number;
  maxSize: number;
};

// Finds the smallest compatible group: the creator plus some of the people who accepted, between minSize and maxSize.
// When several groups of that size work, it picks the one made of the earliest acceptors (first come, first served).
// Returns null if no group works yet.
export function findMatch({ listsOf, creator, acceptors, minSize, maxSize }: MatchInput): UserId[] | null {
  const others = acceptors.filter(id => id !== creator);

  for (let size = minSize; size <= Math.min(maxSize, others.length + 1); size++) {
    const group = pickGroup(listsOf, [creator], others, size);
    if (group) return group;
  }
  return null;
}

// Grows the group one person at a time, trying earlier acceptors first and skipping anyone who clashes
// with someone already in it. Backs up and tries the next person when it gets stuck.
function pickGroup(listsOf: ListsOf, group: UserId[], candidates: readonly UserId[], size: number): UserId[] | null {
  if (group.length === size) return group;

  for (let i = 0; i < candidates.length; i++) {
    const person = candidates[i];
    if (!group.every(member => canBeTogether(listsOf, member, person, size))) continue;
    const found = pickGroup(listsOf, [...group, person], candidates.slice(i + 1), size);
    if (found) return found;
  }
  return null;
}
