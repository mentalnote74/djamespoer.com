import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import test from 'node:test';

test('stdio MCP advertises only health, echoes the nonce, and rejects invalid or disabled calls', { timeout: 8000 }, async () => {
  const child = spawn(process.execPath, [fileURLToPath(new URL('./dottie-health-mcp.mjs', import.meta.url)), '--health-only'], {
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true,
  });
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  let id = 0;
  const notify = (method, params) => child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method, params }) + '\n');
  const request = async (method, params = {}) => {
    const requestId = ++id;
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: requestId, method, params }) + '\n');
    const result = await lines.next();
    assert.equal(result.done, false);
    const response = JSON.parse(result.value);
    assert.equal(response.id, requestId);
    assert.equal(response.error, undefined);
    return response.result;
  };
  try {
    assert.equal((await request('initialize', {
      protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'local-fixture', version: '1.0.0' },
    })).serverInfo.name, 'thingamajob-dottie-test');
    notify('notifications/initialized', {});
    const listed = (await request('tools/list')).tools.map(({ name }) => name);
    const [health] = listed;
    assert.deepEqual(listed, ['thingamajob_test_health']);
    const nonce = '90117ab7-ccf1-47a9-96dd-0709d61400bd';
    assert.deepEqual((await request('tools/call', { name: health, arguments: { nonce } })).structuredContent, {
      status: 'ok', service: 'thingamajob-test', nonce,
    });
    assert.equal((await request('tools/call', { name: health, arguments: { nonce: 'invalid' } })).isError, true);
    for (const name of ['thingamajob_test_generate', 'thingamajob_test_get_pdf', 'thingamajob_test_feedback', 'thingamajob_test_owner_report']) {
      assert.equal((await request('tools/call', { name, arguments: {} })).isError, true);
    }
  } finally {
    child.kill();
  }
});
