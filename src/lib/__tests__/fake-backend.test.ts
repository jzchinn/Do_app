import { describe, expect, it } from '@jest/globals';

import type { DemoUser } from '@/data/demo-users';
import { createFakeBackend, type NewPlan, type VersionDetails } from '@/lib/fake-backend';

// Amy is the creator in most tests.
// - Ben, Cal and Dee are everyone's 1-on-1 friends.
// - Amy left Nia off every list (Nia still has Amy on hers).
const users: DemoUser[] = [
  { id: 'amy', name: 'Amy', lists: { ben: 'oneOnOne', cal: 'oneOnOne', dee: 'oneOnOne' } },
  { id: 'ben', name: 'Ben', lists: { amy: 'oneOnOne', cal: 'oneOnOne', dee: 'oneOnOne' } },
  { id: 'cal', name: 'Cal', lists: { amy: 'oneOnOne', ben: 'oneOnOne', dee: 'oneOnOne' } },
  { id: 'dee', name: 'Dee', lists: { amy: 'oneOnOne', ben: 'oneOnOne', cal: 'oneOnOne' } },
  { id: 'nia', name: 'Nia', lists: { amy: 'oneOnOne', ben: 'oneOnOne' } },
];

const sevenPm: VersionDetails = {
  date: new Date(2027, 0, 15),
  time: { hour: 19, minute: 0 },
  place: { id: 'p1', name: 'Corner Bar', address: '1 Main St', latitude: 0, longitude: 0 },
};
const eightPm: VersionDetails = { ...sevenPm, time: { hour: 20, minute: 0 } };

const drinks = (size: { minSize: number; maxSize: number }): NewPlan => ({ category: 'Drinks', title: 'Drinks', ...sevenPm, ...size });

async function setup(size = { minSize: 3, maxSize: 4 }) {
  const backend = createFakeBackend(users);
  const planId = await backend.postPlan('amy', drinks(size));
  const [plan] = await backend.getVisiblePlans('ben');
  return { backend, planId, original: plan.versions[0].id };
}

describe('who can see a plan', () => {
  it("hides it from the creator's no-go friend, even when they try to accept it directly", async () => {
    const { backend, planId, original } = await setup();
    expect(await backend.getVisiblePlans('nia')).toEqual([]);
    await expect(backend.acceptVersion('nia', planId, original)).rejects.toThrow('Plan not found');
  });

  it("shows friends the plan without the creator or anyone else's responses", async () => {
    const { backend, planId, original } = await setup();
    await backend.acceptVersion('cal', planId, original);

    const views = await backend.getVisiblePlans('ben');
    expect(views).toHaveLength(1);
    expect(views[0].isMine).toBe(false);
    expect(views[0].versions[0].acceptedByMe).toBe(false);
    // Nothing in what Ben receives names Amy or Cal.
    expect(JSON.stringify(views)).not.toMatch(/amy|cal/i);
  });

  it('rejects unknown users', async () => {
    const { backend } = await setup();
    await expect(backend.getVisiblePlans('stranger')).rejects.toThrow('Not signed in');
  });
});

describe('suggesting a change', () => {
  it('keeps the suggester anonymous', async () => {
    const { backend, planId } = await setup();
    await backend.suggestVersion('ben', planId, eightPm);

    const [amysView] = await backend.getVisiblePlans('amy');
    expect(amysView.versions[1].suggestedByMe).toBe(false);
    expect(JSON.stringify(amysView)).not.toMatch(/ben/i);

    const [bensView] = await backend.getVisiblePlans('ben');
    expect(bensView.versions[1]).toMatchObject({ suggestedByMe: true, acceptedByMe: true });
  });

  it("doesn't carry acceptance from one version to another", async () => {
    const { backend, planId, original } = await setup();
    await backend.acceptVersion('ben', planId, original);
    const eight = await backend.suggestVersion('cal', planId, eightPm);

    const [view] = await backend.getVisiblePlans('ben');
    expect(view.versions.find(version => version.id === original)?.acceptedByMe).toBe(true);
    expect(view.versions.find(version => version.id === eight)?.acceptedByMe).toBe(false);
  });

  it('needs the creator to accept a suggestion before it can match', async () => {
    const { backend, planId } = await setup();
    const eight = await backend.suggestVersion('ben', planId, eightPm);
    await backend.acceptVersion('cal', planId, eight);
    expect((await backend.getVisiblePlans('amy'))[0].match).toBeNull();

    await backend.acceptVersion('amy', planId, eight);
    const [view] = await backend.getVisiblePlans('amy');
    expect(view.match?.details.time).toEqual({ hour: 20, minute: 0 });
  });
});

describe('matching', () => {
  it('resolves at the minimum size and reveals names only to the attendees', async () => {
    const { backend, planId, original } = await setup();
    await backend.acceptVersion('ben', planId, original);
    expect((await backend.getVisiblePlans('amy'))[0].match).toBeNull();

    await backend.acceptVersion('cal', planId, original);
    const [view] = await backend.getVisiblePlans('cal');
    expect(view.match?.attendees.map(person => person.name)).toEqual(['Amy', 'Ben', 'Cal']);
  });

  it('hides the matched plan from everyone else, including people who accepted too late', async () => {
    const { backend, planId, original } = await setup();
    await backend.acceptVersion('ben', planId, original);
    await backend.acceptVersion('cal', planId, original);

    expect(await backend.getVisiblePlans('dee')).toEqual([]);
    await expect(backend.acceptVersion('dee', planId, original)).rejects.toThrow('Plan not found');
  });

  it('never overfills when two people accept at the same moment', async () => {
    const { backend, planId, original } = await setup({ minSize: 2, maxSize: 2 });
    const results = await Promise.allSettled([backend.acceptVersion('ben', planId, original), backend.acceptVersion('cal', planId, original)]);

    const [view] = await backend.getVisiblePlans('amy');
    expect(view.match?.attendees).toHaveLength(2);
    expect(results.filter(result => result.status === 'rejected')).toHaveLength(1);
  });

  it('treats a repeated accept as a safe retry', async () => {
    const { backend, planId, original } = await setup({ minSize: 2, maxSize: 3 });
    await backend.acceptVersion('ben', planId, original);
    await backend.acceptVersion('ben', planId, original);

    const [view] = await backend.getVisiblePlans('amy');
    expect(view.match?.attendees.map(person => person.id)).toEqual(['amy', 'ben']);
  });

  it('lets someone withdraw before the match', async () => {
    const { backend, planId, original } = await setup();
    await backend.acceptVersion('ben', planId, original);
    await backend.withdrawAcceptance('ben', planId, original);
    await backend.acceptVersion('cal', planId, original);
    expect((await backend.getVisiblePlans('amy'))[0].match).toBeNull();
  });

  it('locks the plan once matched', async () => {
    const { backend, planId, original } = await setup({ minSize: 2, maxSize: 2 });
    await backend.acceptVersion('ben', planId, original);
    await expect(backend.suggestVersion('ben', planId, eightPm)).rejects.toThrow('This plan is already set');
    await expect(backend.withdrawAcceptance('ben', planId, original)).rejects.toThrow('This plan is already set');
  });
});
