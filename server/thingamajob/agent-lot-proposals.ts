export interface AgentLoTProposal {
  statement: string;
  sourceId: string;
  locator: string;
  jamesContribution: string;
  agentContribution: string;
  stage: 'planned' | 'prototype' | 'shipped';
}

function field(value: unknown, max: number): string {
  if (typeof value !== 'string' || value.length > max || !value.trim()
    || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value))
    throw new Error('Invalid proposal field');
  return value.trim();
}

export function parseAgentLoTProposals(value: unknown): AgentLoTProposal[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > 4) throw new Error('Invalid LoT proposals');
  return value.map((entry: unknown) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)
      || Object.keys(entry).sort().join(',') !== 'agentContribution,jamesContribution,locator,sourceId,stage,statement')
      throw new Error('Invalid proposal fields');
    const input = entry as Record<string, unknown>;
    const stage = input['stage'];
    const sourceId = field(input['sourceId'], 100);
    if ((stage !== 'planned' && stage !== 'prototype' && stage !== 'shipped')
      || !/^[a-zA-Z0-9_-]+$/.test(sourceId))
      throw new Error('Invalid proposal evidence or stage');
    return {
      statement: field(input['statement'], 2000),
      sourceId,
      locator: field(input['locator'], 1000),
      jamesContribution: field(input['jamesContribution'], 300),
      agentContribution: field(input['agentContribution'], 300),
      stage,
    };
  });
}

/** The adapter supplies the trusted producer and source-run reference. */
export function agentProposalInput(proposal: AgentLoTProposal, origin: string) {
  return {
    statement: '[' + proposal.stage + '] ' + proposal.statement,
    proposerAttribution: [
      origin,
      'Work stage: ' + proposal.stage,
      'James: ' + proposal.jamesContribution,
      'Agent: ' + proposal.agentContribution,
    ].join('\n'),
    evidence: [{ sourceId: proposal.sourceId, locator: proposal.locator }],
  };
}
