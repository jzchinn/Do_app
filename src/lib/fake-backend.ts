import { demoUsers, type DemoUser } from '@/data/demo-users';
import { findMatch, isEligible } from '@/lib/matching';
import type { ListsOf, UserId } from '@/types/matching';
import type { Place, PlanTime, PostedPlan } from '@/types/plan';

// Dev-only stand-in for the Supabase backend, so several users can be simulated on one device.
// Each call takes the acting user's id (what the signed-in user will be later) and returns only what
// that person is allowed to see. When Supabase arrives, these functions become backend calls and
// their names and return types stay the same.

// When and where: the parts of a plan that a suggested change can alter.
export type VersionDetails = { date: Date; time: PlanTime; place: Place };

// One version of a plan, as the viewer sees it. Says nothing about who else accepted it or who suggested it.
export type VersionView = VersionDetails & { id: string; isOriginal: boolean; suggestedByMe: boolean; acceptedByMe: boolean };

// A plan as the viewer sees it. Never includes who else is interested, who suggested what, or anyone's lists.
// The creator stays anonymous too, until the plan matches.
export type PlanView = {
  id: string;
  category: string;
  title: string;
  minSize: number;
  maxSize: number;
  isMine: boolean;
  // Empty once the plan has matched.
  versions: VersionView[];
  // Only matched attendees ever see a matched plan, so this is only filled in for them.
  match: { details: VersionDetails; attendees: { id: UserId; name: string }[] } | null;
};

export type NewPlan = Omit<PostedPlan, 'id' | 'size'>;

type StoredVersion = VersionDetails & { id: string; suggestedBy: UserId; acceptedBy: UserId[] };

type StoredPlan = {
  id: string;
  creator: UserId;
  category: string;
  title: string;
  minSize: number;
  maxSize: number;
  // The first version is the creator's original.
  versions: StoredVersion[];
  match: { versionId: string; attendees: UserId[] } | null;
};

export function createFakeBackend(users: readonly DemoUser[]) {
  let plans: StoredPlan[] = [];
  let nextId = 1;
  const listeners = new Set<() => void>();

  const listsOf: ListsOf = id => users.find(user => user.id === id)?.lists ?? {};
  const nameOf = (id: UserId) => users.find(user => user.id === id)?.name ?? 'Someone';
  const newId = () => String(nextId++);
  const changed = () => listeners.forEach(listener => listener());

  // Stands in for sign-in: an unknown user can't do anything.
  function requireUser(viewer: UserId) {
    if (!users.some(user => user.id === viewer)) throw new Error('Not signed in');
  }

  // Before a match: the creator and everyone eligible. After: only the matched attendees.
  function canSee(plan: StoredPlan, viewer: UserId) {
    if (plan.match) return plan.match.attendees.includes(viewer);
    return viewer === plan.creator || isEligible(listsOf, plan.creator, viewer, plan.maxSize);
  }

  // Same error whether the plan doesn't exist or is hidden from you, so nobody learns hidden plans exist.
  function findVisiblePlan(viewer: UserId, planId: string) {
    requireUser(viewer);
    const plan = plans.find(candidate => candidate.id === planId);
    if (!plan || !canSee(plan, viewer)) throw new Error('Plan not found');
    return plan;
  }

  function findVersion(plan: StoredPlan, versionId: string) {
    const version = plan.versions.find(candidate => candidate.id === versionId);
    if (!version) throw new Error('Option not found');
    return version;
  }

  // Resolves at the smallest workable group, as soon as one exists. Only the version that just changed needs checking.
  // This runs in the same step as the acceptance that triggered it, so nothing can sneak in between.
  // Supabase must do the same inside one database transaction that locks the plan.
  function tryToMatch(plan: StoredPlan, version: StoredVersion) {
    if (!version.acceptedBy.includes(plan.creator)) return;
    const attendees = findMatch({ listsOf, creator: plan.creator, acceptors: version.acceptedBy, minSize: plan.minSize, maxSize: plan.maxSize });
    if (attendees) plan.match = { versionId: version.id, attendees };
  }

  // Copies everything, so a screen can never change the stored data by accident.
  const copyDetails = ({ date, time, place }: VersionDetails): VersionDetails => ({ date: new Date(date), time: { ...time }, place: { ...place } });

  function toView(plan: StoredPlan, viewer: UserId): PlanView {
    const matched = plan.match && plan.versions.find(version => version.id === plan.match?.versionId);
    return {
      id: plan.id,
      category: plan.category,
      title: plan.title,
      minSize: plan.minSize,
      maxSize: plan.maxSize,
      isMine: plan.creator === viewer,
      versions: plan.match
        ? []
        : plan.versions.map((version, index) => ({
            id: version.id,
            ...copyDetails(version),
            isOriginal: index === 0,
            suggestedByMe: version.suggestedBy === viewer,
            acceptedByMe: version.acceptedBy.includes(viewer),
          })),
      match: plan.match && matched ? { details: copyDetails(matched), attendees: plan.match.attendees.map(id => ({ id, name: nameOf(id) })) } : null,
    };
  }

  return {
    async getVisiblePlans(viewer: UserId): Promise<PlanView[]> {
      requireUser(viewer);
      return plans.filter(plan => canSee(plan, viewer)).map(plan => toView(plan, viewer)).reverse();
    },

    // The creator automatically accepts their own original version.
    async postPlan(viewer: UserId, plan: NewPlan) {
      requireUser(viewer);
      if (plan.minSize < 2 || plan.minSize > plan.maxSize) throw new Error('Group size must be at least 2, and min can’t be above max');
      const { category, title, minSize, maxSize, ...details } = plan;
      const id = newId();
      plans.push({ id, creator: viewer, category, title, minSize, maxSize, match: null, versions: [{ id: newId(), ...copyDetails(details), suggestedBy: viewer, acceptedBy: [viewer] }] });
      changed();
      return id;
    },

    // Accepting is per version: accepting 7pm says nothing about 8pm. Safe to retry.
    async acceptVersion(viewer: UserId, planId: string, versionId: string) {
      const plan = findVisiblePlan(viewer, planId);
      if (plan.match) {
        if (plan.match.versionId === versionId) return; // A retry after the match went through.
        throw new Error('This plan is already set');
      }
      const version = findVersion(plan, versionId);
      if (version.acceptedBy.includes(viewer)) return;
      version.acceptedBy.push(viewer);
      tryToMatch(plan, version);
      changed();
    },

    async withdrawAcceptance(viewer: UserId, planId: string, versionId: string) {
      const plan = findVisiblePlan(viewer, planId);
      if (plan.match) throw new Error('This plan is already set');
      const version = findVersion(plan, versionId);
      version.acceptedBy = version.acceptedBy.filter(id => id !== viewer);
      changed();
    },

    // Suggests a different time or place. It stays anonymous, and the person suggesting it accepts it automatically.
    async suggestVersion(viewer: UserId, planId: string, details: VersionDetails) {
      const plan = findVisiblePlan(viewer, planId);
      if (plan.match) throw new Error('This plan is already set');
      const version: StoredVersion = { id: newId(), ...copyDetails(details), suggestedBy: viewer, acceptedBy: [viewer] };
      plan.versions.push(version);
      tryToMatch(plan, version);
      changed();
      return version.id;
    },

    // Stand-in for live updates (Supabase Realtime later): call the listener whenever anything changes.
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    // Dev only: wipe every plan.
    async reset() {
      plans = [];
      changed();
    },
  };
}

export type FakeBackend = ReturnType<typeof createFakeBackend>;

// The one shared instance the app's simulator uses. Tests make their own with createFakeBackend.
export const fakeBackend = createFakeBackend(demoUsers);
