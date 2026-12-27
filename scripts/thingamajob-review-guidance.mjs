import { readFileSync } from 'node:fs';
import { assessmentDraft, reviewedGuidance } from '../server/thingamajob/assessment-guidance.ts';

// Read private exports and separate human decisions from stdin. No network or file writes.
function compile({ revision, records, decisions }) {
  const byId = new Map();
  for (const record of records) {
    const prior = byId.get(record.feedbackId);
    if (prior && JSON.stringify(prior) !== JSON.stringify(record)) throw new Error('Conflicting feedback');
    byId.set(record.feedbackId, record);
  }
  const first = byId.get(decisions[0].feedbackId);
  const { workspace, digest, dataMode: mode } = first;
  const approvals = decisions.map(({ feedbackId, evaluationId, acceptedBy, rule }) => {
    const saved = byId.get(feedbackId);
    if (!saved || !evaluationId || saved.evaluationId !== evaluationId || saved.workspace !== workspace
      || saved.digest !== digest || saved.dataMode !== mode || !['TEST', 'PROD'].includes(mode)
      || assessmentDraft(saved.note.feedback)?.rule !== rule)
      throw new Error('Approval mismatch');
    return { feedbackId, acceptedBy, rule };
  });
  const set = { workspace, digest, mode, revision, approvals };
  if (!reviewedGuidance(JSON.stringify(set), workspace, digest, mode)) throw new Error('Invalid set');
  return set;
}

try {
  process.stdout.write(JSON.stringify(compile(JSON.parse(readFileSync(0, 'utf8')))) + '\n');
} catch {
  console.error('No configuration emitted. Check private records, decision IDs, scope and revision.');
  process.exitCode = 1;
}
