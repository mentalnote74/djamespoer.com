import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import test from 'node:test';

test('hosted stdio lists exactly seven PROD tools with fake credentials', { timeout: 10000 }, async t => {
  const dir = mkdtempSync(join(tmpdir(), 'dottie-test-'));
  for (const name of ['access-id', 'access-secret', 'resume-token']) {
    writeFileSync(join(dir, name), 'fake-' + name);
  }
  const entry = fileURLToPath(new URL('../thingamajob/dottie-health-mcp.mjs', import.meta.url));
  const child = spawn(process.execPath, [entry, '--systemd-prod'], {
    env: { CREDENTIALS_DIRECTORY: dir }, windowsHide: true, stdio: ['pipe', 'pipe', 'inherit'],
  });
  t.after(() => { child.kill(); rmSync(dir, { recursive: true, force: true }); });
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  const send = data => child.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...data }) + '\n');
  send({ id: 1, method: 'initialize', params: {
    protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'offline', version: '1' },
  } });
  assert.equal(JSON.parse((await lines.next()).value).result.serverInfo.name, 'thingamajob-dottie-prod');
  send({ method: 'notifications/initialized' });
  send({ id: 2, method: 'tools/list', params: {} });
  const reply = (await lines.next()).value;
  assert.doesNotMatch(reply, /fake-/);
  const expected = ['application', 'feedback', 'generate', 'get_pdf', 'health', 'open_pdf_link', 'owner_report'];
  assert.deepEqual(JSON.parse(reply).result.tools.map(tool => tool.name).sort(),
    expected.map(name => 'thingamajob_prod_' + name));
});
