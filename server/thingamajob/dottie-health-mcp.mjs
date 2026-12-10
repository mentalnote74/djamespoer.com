import { Server } from '@modelcontextprotocol/server';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import { makeActions } from './dottie-actions.mjs';

const health = {
  name: 'thingamajob_test_health',
  description: 'Verify Dottie can invoke the private TEST connector. Echoes a random challenge without contacting Thingamajob.',
  inputSchema: {
    type: 'object',
    properties: { nonce: { type: 'string', format: 'uuid' } },
    required: ['nonce'],
    additionalProperties: false,
  },
  annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
};

const server = new Server({ name: 'thingamajob-dottie-test', version: '0.1.0' }, {
  capabilities: { tools: {} },
});

// This process has no listener. Start it only as the trusted private tunnel's
// stdio child. The platform tunnel and private plugin restrict the caller.
const pipe = Symbol('private stdio caller');
const call = makeActions({ authorize: (context) => context === pipe });
server.setRequestHandler('tools/list', async () => ({ tools: [health] }));
server.setRequestHandler('tools/call', async ({ params }) => {
  if (params.name !== health.name) {
    return { isError: true, content: [{ type: 'text', text: 'Only TEST health is enabled.' }] };
  }
  try {
    const result = await call(health.name, params.arguments ?? {}, pipe);
    return { structuredContent: result, content: [{ type: 'text', text: JSON.stringify(result) }] };
  } catch {
    return { isError: true, content: [{ type: 'text', text: 'Supply a random v4 UUID as nonce.' }] };
  }
});
await server.connect(new StdioServerTransport());
