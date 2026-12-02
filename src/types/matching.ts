import type { FriendList } from '@/data/demo-friends';

export type UserId = string;

// One person's private lists: which list each friend is on.
// Anyone missing is "not at all", so a friend can be left off to keep them away from your plans.
export type PeopleLists = Readonly<Record<UserId, FriendList>>;

// Looks up anyone's private lists. Only the matching code reads other people's lists.
export type ListsOf = (userId: UserId) => PeopleLists;
