import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../public/js/cloudflare-beacon.js', import.meta.url), 'utf8');

function run({ token = '', readyState = 'loading', existingSrc = '' }) {
  const scripts = [];
  if (existingSrc) scripts.push({ src: existingSrc });
  const listeners = {};
  const document = {
    readyState,
    body: { appendChild(node) { scripts.push(node); } },
    createElement() {
      const attrs = {};
      return {
        src: '',
        defer: false,
        setAttribute(name, value) { attrs[name] = value; },
        getAttribute(name) { return attrs[name] ?? null; },
      };
    },
    querySelector(selector) {
      if (selector === 'meta[name="cf-beacon-token"]') return { content: token };
      if (selector.includes('beacon.min.js')) {
        return scripts.find((script) => String(script.src).includes('beacon.min.js')) ?? null;
      }
      return null;
    },
  };
  const state = { scripts, listeners, idle: null };
  const window = {
    document,
    requestIdleCallback(callback) {
      state.idle = callback;
      return 1;
    },
    addEventListener(type, callback) {
      listeners[type] = callback;
    },
    setTimeout,
  };
  window.window = window;
  vm.runInNewContext(source, { document, window });
  return state;
}

test('does nothing when the beacon token is empty', () => {
  const result = run({ token: '' });
  assert.equal(result.listeners.load, undefined);
  assert.equal(result.idle, null);
  assert.deepEqual(result.scripts, []);
});

test('injects beacon.min.js after window load and idle, once', () => {
  const result = run({ token: 'site-token' });
  assert.equal(typeof result.listeners.load, 'function');
  assert.equal(result.scripts.length, 0);
  result.listeners.load();
  assert.equal(typeof result.idle, 'function');
  result.idle();
  assert.equal(result.scripts.length, 1);
  assert.equal(result.scripts[0].src, 'https://static.cloudflareinsights.com/beacon.min.js');
  assert.equal(result.scripts[0].defer, true);
  assert.equal(result.scripts[0].getAttribute('data-cf-beacon'), '{"token":"site-token"}');
  result.idle();
  assert.equal(result.scripts.length, 1);
});

test('does not add a second beacon when Cloudflare already injected one', () => {
  const result = run({
    token: 'site-token',
    readyState: 'complete',
    existingSrc: 'https://static.cloudflareinsights.com/beacon.min.js',
  });
  result.idle();
  assert.equal(result.scripts.length, 1);
  assert.equal(result.scripts[0].src, 'https://static.cloudflareinsights.com/beacon.min.js');
});
