import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyState, reconcile, returnClaim, abandonClaim, readMode } from './prep.ts';

const now = new Date('2026-12-22T17:00:00Z');
const later = new Date('2026-12-22T17:05:00Z');

function row(overrides) {
  return { row: 132, requisition: 'Greenhouse 5079753101', action: '', revision: '', state: '', returnedRevision: '', ...overrides };
}

function switchedOn() {
  return { ...emptyState(), switchOn: true };
}

const auto = (rows) => ({ mode: 'AUTO', rows });

test('a READY commit is queued and claimed once', () => {
  const first = reconcile(switchedOn(), auto([row({ action: 'READY', revision: '1' })]), { now, batchMax: 1 });
  assert.equal(first.dispatch?.items[0].key, 'Greenhouse 5079753101|1|READY');
  assert.deepEqual(
    first.writes.filter((write) => write.column === 'AC').map((write) => write.value),
    ['QUEUED', 'CLAIMED'],
  );

  // The same cells read again (a duplicate push or an unrelated edit) change nothing.
  const again = reconcile(first.state, auto([row({ action: 'READY', revision: '1', state: 'CLAIMED' })]), { now: later, batchMax: 1 });
  assert.equal(again.dispatch, null);
  assert.deepEqual(again.writes, []);
});

test('a finished event never runs again', () => {
  const claimed = reconcile(switchedOn(), auto([row({ action: 'READY', revision: '1' })]), { now, batchMax: 1 }).state;
  const done = reconcile(claimed, auto([row({ action: 'READY', revision: '1', state: 'DONE', returnedRevision: '1' })]), { now: later, batchMax: 1 });
  assert.equal(done.state.claim, null);
  assert.equal(done.state.seen['Greenhouse 5079753101|1|READY'], 'done');
  assert.equal(done.dispatch, null);
});

test('the same revision under a new action is refused, not replayed', () => {
  const claimed = reconcile(switchedOn(), auto([row({ action: 'READY', revision: '1' })]), { now, batchMax: 1 }).state;
  const replay = reconcile(claimed, auto([row({ action: 'REWORK', revision: '1', state: 'CLAIMED' })]), { now: later, batchMax: 1 });
  assert.equal(replay.state.seen['Greenhouse 5079753101|1|REWORK'], 'rejected');
  assert.equal(replay.state.queue.length, 0);
  assert.match(replay.writes[0].value, /advance AB/);
});

test('a newer revision supersedes a queued one', () => {
  const paused = { ...emptyState(), switchOn: false };
  const queued = reconcile(paused, auto([row({ action: 'READY', revision: '1' })]), { now, batchMax: 1 }).state;
  const newer = reconcile(queued, auto([row({ action: 'REWORK', revision: '2' })]), { now: later, batchMax: 1 }).state;
  assert.deepEqual(newer.queue.map((item) => item.key), ['Greenhouse 5079753101|2|REWORK']);
  assert.equal(newer.seen['Greenhouse 5079753101|1|READY'], 'superseded');

  // A late, lower revision is ignored.
  const stale = reconcile(newer, auto([row({ action: 'READY', revision: '1' })]), { now: later, batchMax: 1 });
  assert.deepEqual(stale.state.queue.map((item) => item.key), ['Greenhouse 5079753101|2|REWORK']);
});

test('a newer revision supersedes the active claim, and its stale result is refused', () => {
  const claimed = reconcile(switchedOn(), auto([row({ action: 'READY', revision: '1' })]), { now, batchMax: 1 }).state;
  // Rework 2 lands while revision 1 is claimed; it waits, then takes the next claim.
  const rework = reconcile(claimed, auto([row({ action: 'REWORK', revision: '2', state: 'CLAIMED' })]), { now: later, batchMax: 1 });
  assert.equal(rework.state.seen['Greenhouse 5079753101|1|READY'], 'superseded');
  assert.equal(rework.dispatch?.items[0].key, 'Greenhouse 5079753101|2|REWORK');

  // The old run finishing late with AJ = 1 can't close revision 2.
  const late = reconcile(rework.state, auto([row({ action: 'REWORK', revision: '2', state: 'DONE', returnedRevision: '1' })]), { now: later, batchMax: 1 });
  assert.notEqual(late.state.claim, null);
  assert.deepEqual(late.writes.find((write) => write.column === 'AC'), { row: 132, column: 'AC', value: 'CLAIMED' });
});

test('one claim at a time: a second row waits for the first to finish', () => {
  const second = row({ row: 133, requisition: 'Ashby abc', action: 'READY', revision: '1' });
  const first = reconcile(switchedOn(), auto([row({ action: 'READY', revision: '1' }), second]), { now, batchMax: 1 });
  assert.equal(first.dispatch?.items.length, 1);
  assert.deepEqual(first.state.queue.map((item) => item.key), ['Ashby abc|1|READY']);

  const busy = reconcile(first.state, auto([row({ action: 'READY', revision: '1', state: 'CLAIMED' }), second]), { now: later, batchMax: 1 });
  assert.equal(busy.dispatch, null);

  const blocked = reconcile(busy.state, auto([row({ action: 'READY', revision: '1', state: 'BLOCKED' }), second]), { now: later, batchMax: 1 });
  assert.equal(blocked.state.seen['Greenhouse 5079753101|1|READY'], 'blocked');
  assert.equal(blocked.dispatch?.items[0].key, 'Ashby abc|1|READY');
});

test('a batch is one claim and one wake-up', () => {
  const rows = [row({ action: 'READY', revision: '1' }), row({ row: 133, requisition: 'Ashby abc', action: 'READY', revision: '1' })];
  const batch = reconcile(switchedOn(), auto(rows), { now, batchMax: 5 });
  assert.equal(batch.dispatch?.items.length, 2);
  assert.equal(batch.state.queue.length, 0);
});

test('stop: nothing is handed out unless the switch is on and Prep Control allows it', () => {
  const ready = [row({ action: 'READY', revision: '1' })];
  assert.equal(reconcile(emptyState(), auto(ready), { now, batchMax: 1 }).dispatch, null);
  assert.equal(reconcile(switchedOn(), { mode: 'PAUSED', rows: ready }, { now, batchMax: 1 }).dispatch, null);
  assert.equal(reconcile(switchedOn(), { mode: 'auto?', rows: ready }, { now, batchMax: 1 }).dispatch, null);
  assert.equal(reconcile(switchedOn(), { mode: '', rows: ready }, { now, batchMax: 1 }).dispatch, null);

  // MANUAL hands out nothing on its own; an authorized one-time release hands out one claim.
  const manual = reconcile(switchedOn(), { mode: 'MANUAL', rows: ready }, { now, batchMax: 1 });
  assert.equal(manual.dispatch, null);
  const once = reconcile(manual.state, { mode: 'MANUAL', rows: ready }, { now: later, batchMax: 1, dispatchOnce: true });
  assert.equal(once.dispatch?.items.length, 1);

  // A one-time release still respects the kill switch, and says why it held.
  const off = reconcile(emptyState(), { mode: 'MANUAL', rows: ready }, { now, batchMax: 1, dispatchOnce: true });
  assert.equal(off.dispatch, null);
  assert.equal(off.heldBecause, 'router switch is off');
});

test('Prep Control fails closed on anything but MANUAL or AUTO', () => {
  assert.equal(readMode(' auto '), 'AUTO');
  assert.equal(readMode('MANUAL'), 'MANUAL');
  assert.equal(readMode('AUTO / MANUAL'), 'PAUSED');
  assert.equal(readMode(''), 'PAUSED');
});

test('only READY and REWORK commits wake Prep; bad revisions are refused once', () => {
  const rows = [
    row({ action: 'QA PASS', revision: '1' }),
    row({ row: 140, requisition: 'Lever x', action: 'READY', revision: 'two' }),
  ];
  const first = reconcile(switchedOn(), auto(rows), { now, batchMax: 1 });
  assert.equal(first.dispatch, null);
  assert.equal(first.writes.length, 1);
  assert.equal(reconcile(first.state, auto(rows), { now: later, batchMax: 1 }).writes.length, 0);
});

test('a failed wake-up returns the claim to the head of the queue', () => {
  const claimed = reconcile(switchedOn(), auto([row({ action: 'READY', revision: '1' })]), { now, batchMax: 1 }).state;
  const { state, writes } = returnClaim(claimed, 'HTTP 502', later);
  assert.equal(state.claim, null);
  assert.equal(state.queue[0].key, 'Greenhouse 5079753101|1|READY');
  assert.equal(writes.find((write) => write.column === 'AC').value, 'QUEUED');
});

test('an operator can abandon a stuck claim without requeueing it', () => {
  const claimed = reconcile(switchedOn(), auto([row({ action: 'READY', revision: '1' })]), { now, batchMax: 1 }).state;
  const state = abandonClaim(claimed, later);
  assert.equal(state.claim, null);
  assert.equal(state.queue.length, 0);
  assert.equal(state.seen['Greenhouse 5079753101|1|READY'], 'abandoned');
});
