// The Prep queue's rules, kept free of I/O so they can be tested directly.
//
// An input owner commits work by writing two cells on an Application Queue
// row: AA (READY or REWORK) and AB (packet revision, a positive integer that
// only goes up). Each reconcile compares the sheet with what the router has
// already seen and decides what to queue, what is stale, whether the active
// claim has finished and whether to hand the next claim to the Prep chair.
//
// Columns the router writes: AC state, AD claimed revision, AK receipt,
// AL claimed UTC. The Prep agent writes AE:AJ, AM and AC = DONE or BLOCKED.

export type Action = 'READY' | 'REWORK';
export type Mode = 'PAUSED' | 'MANUAL' | 'AUTO';

// One Application Queue row, reduced to the cells the router reads.
export interface QueueRow {
  row: number;
  requisition: string; // E: the stable identity; row numbers can move
  action: string; // AA
  revision: string; // AB
  state: string; // AC
  returnedRevision: string; // AJ
}

export interface Snapshot {
  mode: string; // Prep Control!B2
  rows: QueueRow[];
}

export interface PrepEvent {
  key: string; // requisition | revision | action
  requisition: string;
  row: number;
  action: Action;
  revision: number;
}

export interface Claim {
  id: string;
  at: string;
  items: PrepEvent[];
}

type Outcome = 'queued' | 'claimed' | 'done' | 'blocked' | 'superseded' | 'rejected' | 'abandoned';

export interface PrepState {
  // The router's own kill switch. Off until someone turns it on.
  switchOn: boolean;
  // Every event key the router has accepted or refused, and how it ended.
  seen: Record<string, Outcome>;
  // The highest revision committed for each requisition.
  latestRevision: Record<string, number>;
  queue: PrepEvent[];
  claim: Claim | null;
  log: string[];
}

// A single cell for the router to write, e.g. { row: 132, column: 'AC', value: 'QUEUED' }.
export interface CellWrite {
  row: number;
  column: RouterColumn;
  value: string;
}

export type RouterColumn = 'AC' | 'AD' | 'AK' | 'AL';

export interface ReconcileOptions {
  now: Date;
  batchMax: number;
  // An authorized one-time release, used in MANUAL mode.
  dispatchOnce?: boolean;
}

export interface ReconcileResult {
  state: PrepState;
  writes: CellWrite[];
  dispatch: Claim | null;
  // Why a requested one-time release did not happen, if it didn't.
  heldBecause?: string;
}

const maxLogLines = 50;

export function emptyState(): PrepState {
  return { switchOn: false, seen: {}, latestRevision: {}, queue: [], claim: null, log: [] };
}

export function eventKey(requisition: string, revision: number, action: Action): string {
  return `${requisition}|${revision}|${action}`;
}

// Unknown, blank or conflicting text fails closed to PAUSED.
export function readMode(cell: string): Mode {
  const mode = cell.trim().toUpperCase();
  return mode === 'MANUAL' || mode === 'AUTO' ? mode : 'PAUSED';
}

export function reconcile(previous: PrepState, snapshot: Snapshot, options: ReconcileOptions): ReconcileResult {
  const state = structuredClone(previous);
  const writes: CellWrite[] = [];
  const stamp = options.now.toISOString();
  const note = (line: string) => {
    state.log.push(`${stamp} ${line}`);
    if (state.log.length > maxLogLines) state.log.splice(0, state.log.length - maxLogLines);
  };

  acceptNewCommits(state, snapshot.rows, writes, note);
  settleClaim(state, snapshot.rows, writes, note);

  const mode = readMode(snapshot.mode);
  const result: ReconcileResult = { state, writes, dispatch: null };
  const blocker = dispatchBlocker(state, mode, options.dispatchOnce === true);
  if (blocker) {
    if (options.dispatchOnce) result.heldBecause = blocker;
    return result;
  }

  const items = state.queue.splice(0, Math.max(1, options.batchMax));
  const claim: Claim = { id: `claim-${options.now.getTime()}`, at: stamp, items };
  state.claim = claim;
  for (const item of items) {
    state.seen[item.key] = 'claimed';
    writes.push(
      { row: item.row, column: 'AC', value: 'CLAIMED' },
      { row: item.row, column: 'AD', value: String(item.revision) },
      { row: item.row, column: 'AL', value: stamp },
      { row: item.row, column: 'AK', value: receipt(item.key, 'claimed', claim.id) },
    );
  }
  note(`claimed ${items.map((item) => item.key).join(', ')} as ${claim.id}`);
  result.dispatch = claim;
  return result;
}

// Finds READY/REWORK commits the router hasn't seen and queues or refuses them.
function acceptNewCommits(state: PrepState, rows: QueueRow[], writes: CellWrite[], note: (line: string) => void): void {
  for (const row of rows) {
    const action = row.action.trim().toUpperCase();
    if (action !== 'READY' && action !== 'REWORK') continue;

    const requisition = row.requisition.trim();
    const revision = Number(row.revision.trim());
    if (!requisition || !Number.isInteger(revision) || revision < 1) {
      const key = `invalid|${row.row}|${action}|${row.revision.trim()}`;
      if (state.seen[key]) continue;
      state.seen[key] = 'rejected';
      writes.push({ row: row.row, column: 'AK', value: receipt(key, 'rejected', 'needs E requisition and AB positive integer') });
      note(`rejected row ${row.row}: missing requisition or bad revision`);
      continue;
    }

    const key = eventKey(requisition, revision, action);
    if (state.seen[key]) continue; // duplicate delivery or an unrelated edit

    const latest = state.latestRevision[requisition] ?? 0;
    if (revision < latest) {
      state.seen[key] = 'superseded';
      note(`${key} is older than revision ${latest}; ignored`);
      continue;
    }
    if (revision === latest) {
      // Same revision under a different action: replaying needs a new AB.
      state.seen[key] = 'rejected';
      writes.push({ row: row.row, column: 'AK', value: receipt(key, 'rejected', `revision ${revision} already committed; advance AB`) });
      note(`${key} rejected: revision already committed`);
      continue;
    }

    // A newer revision drops any queued older one for the same requisition.
    state.queue = state.queue.filter((queued) => {
      if (queued.requisition !== requisition) return true;
      state.seen[queued.key] = 'superseded';
      note(`${queued.key} superseded by ${key}`);
      return false;
    });

    state.latestRevision[requisition] = revision;
    state.seen[key] = 'queued';
    state.queue.push({ key, requisition, row: row.row, action, revision });
    writes.push(
      { row: row.row, column: 'AC', value: 'QUEUED' },
      { row: row.row, column: 'AK', value: receipt(key, 'queued') },
    );
    note(`queued ${key} from row ${row.row}`);
  }
}

// Closes the active claim once every item in it is DONE, BLOCKED or superseded.
function settleClaim(state: PrepState, rows: QueueRow[], writes: CellWrite[], note: (line: string) => void): void {
  const claim = state.claim;
  if (!claim) return;

  let open = 0;
  for (const item of claim.items) {
    if (isSettled(state.seen[item.key])) continue;

    // A newer revision replaced this one; the Prep agent stops at its next checkpoint.
    if ((state.latestRevision[item.requisition] ?? 0) > item.revision) {
      state.seen[item.key] = 'superseded';
      note(`${item.key} superseded while claimed`);
      continue;
    }

    const row = rows.find((candidate) => candidate.requisition.trim() === item.requisition);
    const rowState = row?.state.trim().toUpperCase() ?? '';
    if (row && rowState === 'DONE') {
      if (Number(row.returnedRevision.trim()) === item.revision) {
        state.seen[item.key] = 'done';
        note(`${item.key} done`);
        continue;
      }
      // A stale return can't stand as the active revision.
      writes.push(
        { row: row.row, column: 'AC', value: 'CLAIMED' },
        { row: row.row, column: 'AK', value: receipt(item.key, 'rejected', `DONE needs AJ = ${item.revision}`) },
      );
      note(`${item.key} DONE refused: AJ was "${row.returnedRevision}"`);
    } else if (row && rowState === 'BLOCKED') {
      state.seen[item.key] = 'blocked';
      note(`${item.key} blocked by an input defect`);
      continue;
    }
    open++;
  }

  if (open === 0) {
    note(`${claim.id} closed`);
    state.claim = null;
  }
}

function isSettled(outcome: Outcome | undefined): boolean {
  return outcome === 'done' || outcome === 'blocked' || outcome === 'superseded' || outcome === 'abandoned';
}

// Returns why nothing can be handed out now, or null when a claim may start.
function dispatchBlocker(state: PrepState, mode: Mode, dispatchOnce: boolean): string | null {
  if (state.claim) return `busy with ${state.claim.id}`;
  if (state.queue.length === 0) return 'queue is empty';
  if (!state.switchOn) return 'router switch is off';
  if (mode === 'PAUSED') return 'Prep Control is PAUSED';
  if (mode === 'MANUAL' && !dispatchOnce) return 'Prep Control is MANUAL';
  return null;
}

// Puts a claim's items back at the head of the queue after a failed wake-up.
export function returnClaim(previous: PrepState, error: string, now: Date): { state: PrepState; writes: CellWrite[] } {
  const state = structuredClone(previous);
  const claim = state.claim;
  if (!claim) return { state, writes: [] };
  state.claim = null;
  state.queue.unshift(...claim.items);
  const writes: CellWrite[] = [];
  for (const item of claim.items) {
    state.seen[item.key] = 'queued';
    writes.push(
      { row: item.row, column: 'AC', value: 'QUEUED' },
      { row: item.row, column: 'AD', value: '' },
      { row: item.row, column: 'AL', value: '' },
      { row: item.row, column: 'AK', value: receipt(item.key, 'queued', `wake failed: ${error}`) },
    );
  }
  state.log.push(`${now.toISOString()} ${claim.id} returned to queue: ${error}`);
  return { state, writes };
}

// Clears a stuck claim without requeueing it. The input owner re-commits with a new AB.
export function abandonClaim(previous: PrepState, now: Date): PrepState {
  const state = structuredClone(previous);
  if (!state.claim) return state;
  for (const item of state.claim.items) {
    if (!isSettled(state.seen[item.key])) state.seen[item.key] = 'abandoned';
  }
  state.log.push(`${now.toISOString()} ${state.claim.id} abandoned by an operator`);
  state.claim = null;
  return state;
}

// The compact AK receipt: the idempotency key, what happened, and any detail.
function receipt(key: string, outcome: Outcome, detail?: string): string {
  return JSON.stringify(detail ? { key, outcome, detail } : { key, outcome });
}
