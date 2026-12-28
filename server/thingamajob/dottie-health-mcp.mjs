import { createProductionBridge, productionTools } from './dottie-prod-bridge.mjs';
import { createLiveBridge, liveTools } from './dottie-live-bridge.mjs';
import { existsSync, readFileSync } from 'node:fs';
import { createFixtureBridge, fixtureTools } from './dottie-fixture-bridge.mjs';
import { Server } from '@modelcontextprotocol/server';
import { StdioServerTransport } from '@modelcontextprotocol/server/stdio';
import { makeActions, privateResumeUriPrefix } from './dottie-actions.mjs';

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


// This process has no listener. Start it only as the trusted private tunnel's
// stdio child. The platform tunnel and private plugin restrict the caller.
const pipe = Symbol('private stdio caller');
const call = makeActions({ authorize: (context) => context === pipe });
const settings = new URL('../../tmp/dottie-mcp-fixture.json', import.meta.url);
const hosted = process.argv.includes('--systemd-prod') && !process.argv.includes('--health-only');
const local = !hosted && !process.argv.includes('--health-only') && existsSync(settings)
  ? JSON.parse(readFileSync(settings, 'utf8'))
  : {};
const productionBridge = hosted
  ? (await import('../dottie-tunnel/credentials.mjs')).hostedBridge()
  : local.dataMode === 'PROD' ? createProductionBridge(local.credentialReader, local.oneRunGate) : undefined;
const server = new Server({ name: 'thingamajob-dottie-' + (productionBridge ? 'prod' : 'test'), version: '0.1.0' }, {
  capabilities: { tools: {}, ...(productionBridge && { resources: {} }) },
});
const liveBridge = !productionBridge && local.live ? createLiveBridge(local.live) : undefined;
const fixtureBridge = !productionBridge && !liveBridge && local.pdf ? await createFixtureBridge(local.pdf) : undefined;
const bridge = liveBridge ?? fixtureBridge;
const bridgeTools = liveBridge ? liveTools : fixtureBridge ? fixtureTools : [];
server.setRequestHandler('tools/list', async () => ({ tools: [...(productionBridge ? productionTools(health) : [health]), ...bridgeTools] }));
server.setRequestHandler('tools/call', async ({ params }) => {
  if (productionBridge && params.name.startsWith('thingamajob_prod_')) {
    try {
      return await productionBridge(params.name, params.arguments ?? {});
    } catch {
      return { isError: true, content: [{ type: 'text', text: 'Invalid or unavailable scoped production request.' }] };
    }
  }
  if (params.name !== health.name || productionBridge) {
    if (bridge && bridgeTools.some(({ name }) => name === params.name)) {
      try {
        return await bridge(params.name, params.arguments ?? {});
      } catch {
        return { isError: true, content: [{ type: 'text', text: 'Invalid or unavailable scoped TEST request.' }] };
      }
    }
    return { isError: true, content: [{ type: 'text', text: 'Only TEST health is enabled.' }] };
  }
  try {
    const result = await call(health.name, params.arguments ?? {}, pipe);
    return { structuredContent: result, content: [{ type: 'text', text: JSON.stringify(result) }] };
  } catch {
    return { isError: true, content: [{ type: 'text', text: 'Supply a random v4 UUID as nonce.' }] };
  }
});
if (productionBridge) {
  server.setRequestHandler('resources/list', async () => ({ resources: [] }));
  server.setRequestHandler('resources/templates/list', async () => ({ resourceTemplates: [{
    uriTemplate: privateResumeUriPrefix + '{evaluationId}',
    name: 'Private résumé PDF', mimeType: 'application/pdf',
  }] }));
  server.setRequestHandler('resources/read', async ({ params }) => productionBridge.readResource(params.uri));
}
await server.connect(new StdioServerTransport());
