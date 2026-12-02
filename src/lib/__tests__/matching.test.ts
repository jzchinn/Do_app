import { describe, expect, it } from '@jest/globals';

import { canBeTogether, findMatch, isCompatibleGroup, isEligible } from '@/lib/matching';
import type { ListsOf, PeopleLists } from '@/types/matching';

// Builds a lookup from everyone's lists. People not mentioned have empty lists.
const listsFrom = (all: Record<string, PeopleLists>): ListsOf => id => all[id] ?? {};

describe('canBeTogether', () => {
  const listsOf = listsFrom({
    amy: { ben: 'oneOnOne', cal: 'threePlus', dee: 'oneOnOne' },
    ben: { amy: 'oneOnOne' },
    cal: { amy: 'oneOnOne' },
    dee: {}, // Dee left Amy off every list.
  });

  it('allows 1-on-1 friends at any size', () => {
    expect(canBeTogether(listsOf, 'amy', 'ben', 2)).toBe(true);
    expect(canBeTogether(listsOf, 'amy', 'ben', 5)).toBe(true);
  });

  it('needs at least 3 people for a 3+ friend, from either side', () => {
    expect(canBeTogether(listsOf, 'amy', 'cal', 2)).toBe(false);
    expect(canBeTogether(listsOf, 'cal', 'amy', 2)).toBe(false);
    expect(canBeTogether(listsOf, 'amy', 'cal', 3)).toBe(true);
  });

  it('treats being left off a list as "not at all", even if the other person is keen', () => {
    expect(canBeTogether(listsOf, 'amy', 'dee', 10)).toBe(false);
  });
});

describe('isCompatibleGroup', () => {
  const listsOf = listsFrom({
    amy: { ben: 'threePlus', cal: 'oneOnOne' },
    ben: { amy: 'oneOnOne', cal: 'oneOnOne' },
    cal: { amy: 'oneOnOne', ben: 'oneOnOne' },
  });

  it('checks every pair at the size of the whole group', () => {
    expect(isCompatibleGroup(listsOf, ['amy', 'ben'])).toBe(false);
    expect(isCompatibleGroup(listsOf, ['amy', 'ben', 'cal'])).toBe(true);
  });

  it('fails if any one pair clashes', () => {
    const noFriendship = listsFrom({ amy: { ben: 'oneOnOne', cal: 'oneOnOne' }, ben: { amy: 'oneOnOne' }, cal: { amy: 'oneOnOne' } });
    expect(isCompatibleGroup(noFriendship, ['amy', 'ben', 'cal'])).toBe(false);
  });
});

describe('isEligible', () => {
  const listsOf = listsFrom({
    amy: { ben: 'oneOnOne', cal: 'fourPlus', eve: 'oneOnOne' },
    ben: { amy: 'oneOnOne' },
    cal: { amy: 'oneOnOne' },
    dee: { amy: 'oneOnOne' }, // Amy left Dee off every list.
    eve: {}, // Eve left Amy off every list.
  });

  it('shows the plan to friends who could attend', () => {
    expect(isEligible(listsOf, 'amy', 'ben', 2)).toBe(true);
  });

  it("never shows the plan to the creator's no-go friends", () => {
    expect(isEligible(listsOf, 'amy', 'dee', 10)).toBe(false);
  });

  it('hides the plan from someone who left the creator off their lists', () => {
    expect(isEligible(listsOf, 'amy', 'eve', 10)).toBe(false);
  });

  it('hides the plan when it can never get big enough for that pair', () => {
    expect(isEligible(listsOf, 'amy', 'cal', 3)).toBe(false);
    expect(isEligible(listsOf, 'amy', 'cal', 4)).toBe(true);
  });

  it("doesn't count the creator as eligible for their own plan", () => {
    expect(isEligible(listsOf, 'amy', 'amy', 10)).toBe(false);
  });
});

describe('findMatch', () => {
  const everyoneFriends = listsFrom({
    amy: { ben: 'oneOnOne', cal: 'oneOnOne', dee: 'oneOnOne' },
    ben: { amy: 'oneOnOne', cal: 'oneOnOne', dee: 'oneOnOne' },
    cal: { amy: 'oneOnOne', ben: 'oneOnOne', dee: 'oneOnOne' },
    dee: { amy: 'oneOnOne', ben: 'oneOnOne', cal: 'oneOnOne' },
  });

  it('waits until enough people accept', () => {
    expect(findMatch({ listsOf: everyoneFriends, creator: 'amy', acceptors: ['amy', 'ben'], minSize: 3, maxSize: 4 })).toBeNull();
  });

  it('resolves at the minimum size with the earliest acceptors', () => {
    expect(findMatch({ listsOf: everyoneFriends, creator: 'amy', acceptors: ['amy', 'cal', 'ben', 'dee'], minSize: 3, maxSize: 4 })).toEqual(['amy', 'cal', 'ben']);
  });

  it('skips an early acceptor who clashes with the group', () => {
    const listsOf = listsFrom({
      amy: { ben: 'oneOnOne', cal: 'oneOnOne', dee: 'oneOnOne' },
      ben: { amy: 'oneOnOne', dee: 'oneOnOne' }, // Ben and Cal aren't friends.
      cal: { amy: 'oneOnOne', dee: 'oneOnOne' },
      dee: { amy: 'oneOnOne', ben: 'oneOnOne', cal: 'oneOnOne' },
    });
    expect(findMatch({ listsOf, creator: 'amy', acceptors: ['ben', 'cal', 'dee'], minSize: 3, maxSize: 3 })).toEqual(['amy', 'ben', 'dee']);
  });

  it('goes above the minimum when only a bigger group works', () => {
    const listsOf = listsFrom({
      amy: { ben: 'fourPlus', cal: 'oneOnOne', dee: 'oneOnOne' },
      ben: { amy: 'oneOnOne', cal: 'oneOnOne', dee: 'oneOnOne' },
      cal: { amy: 'oneOnOne', ben: 'oneOnOne', dee: 'fourPlus' },
      dee: { amy: 'oneOnOne', ben: 'oneOnOne', cal: 'oneOnOne' },
    });
    expect(findMatch({ listsOf, creator: 'amy', acceptors: ['ben', 'cal', 'dee'], minSize: 3, maxSize: 4 })).toEqual(['amy', 'ben', 'cal', 'dee']);
    expect(findMatch({ listsOf, creator: 'amy', acceptors: ['ben', 'cal', 'dee'], minSize: 3, maxSize: 3 })).toBeNull();
  });

  it('always includes the creator', () => {
    const listsOf = listsFrom({
      amy: { ben: 'oneOnOne' },
      ben: { amy: 'oneOnOne', cal: 'oneOnOne' },
      cal: { ben: 'oneOnOne' },
    });
    // Ben and Cal get along, but the plan is Amy's and Amy isn't friends with Cal.
    expect(findMatch({ listsOf, creator: 'amy', acceptors: ['ben', 'cal'], minSize: 2, maxSize: 3 })).toEqual(['amy', 'ben']);
  });
});
