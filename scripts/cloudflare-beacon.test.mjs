import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../public/js/cloudflare-beacon.js', import.meta.url), 'utf8');

function run({ token = '', readyState = 'loading', existingSrc = '', visibilityState = 'visible' }) {
  const scripts = [];
  if (existingSrc) scripts.push({ src: existingSrc });
  const listeners = {};
  const documentListeners = {};
  const timers = [];
  const document = {
    readyState,
    visibilityState,
    body: { appendChild(node) { scripts.push(node); } },
    documentElement: { scrollTop: 0 },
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
    addEventListener(type, callback) {
      documentListeners[type] = callback;
    },
    removeEventListener(type) {
      delete documentListeners[type];
    },
  };
  const state = { scripts, listeners, documentListeners, timers, idle: null, window: null, document };
  const window = {
    document,
    scrollY: 0,
    requestIdleCallback(callback) {
      state.idle = callback;
      return 1;
    },
    addEventListener(type, callback) {
      listeners[type] = callback;
    },
    removeEventListener(type) {
      delete listeners[type];
    },
    setTimeout(callback, delay) {
      timers.push({ callback, delay });
      return timers.length;
    },
    clearTimeout(id) {
      if (timers[id - 1]) timers[id - 1].cleared = true;
    },
  };
  window.window = window;
  state.window = window;
  vm.runInNewContext(source, { document, window });
  return state;
}

function tenSecondTimer(result) {
  return result.timers.find((timer) => timer.delay === 10000 && !timer.cleared);
}

test('does nothing when the beacon token is empty', () => {
  const result = run({ token: '' });
  assert.equal(result.listeners.load, undefined);
  assert.equal(result.idle, null);
  assert.deepEqual(result.scripts, []);
});

test('waits out the blocking window, then injects beacon.min.js once from idle', () => {
  const result = run({ token: 'site-token' });
  assert.equal(typeof result.listeners.load, 'function');
  result.listeners.load();
  assert.equal(result.scripts.length, 0);
  assert.equal(result.idle, null);
  const timer = tenSecondTimer(result);
  assert.ok(timer);
  timer.callback();
  assert.equal(typeof result.idle, 'function');
  assert.equal(result.scripts.length, 0);
  result.idle();
  assert.equal(result.scripts.length, 1);
  assert.equal(result.scripts[0].src, 'https://static.cloudflareinsights.com/beacon.min.js');
  assert.equal(result.scripts[0].defer, true);
  assert.equal(result.scripts[0].getAttribute('data-cf-beacon'), '{"token":"site-token"}');
  result.idle();
  assert.equal(result.scripts.length, 1);
});

test('pointerdown or a key before the timeout reaches idle and cancels the timeout', () => {
  const result = run({ token: 'site-token', readyState: 'complete' });
  const timer = tenSecondTimer(result);
  result.listeners.keydown();
  assert.equal(timer.cleared, true);
  assert.equal(typeof result.idle, 'function');
  result.idle();
  assert.equal(result.scripts.length, 1);
});

test('ignores browser-driven scrolling and reacts to wheel or touch input', () => {
  for (const input of ['wheel', 'touchstart']) {
    const result = run({ token: 'site-token', readyState: 'complete' });
    assert.equal(result.listeners.scroll, undefined);
    assert.equal(result.idle, null);
    result.listeners[input]();
    assert.equal(typeof result.idle, 'function');
  }
});

test('a hidden tab reaches idle and a visible tab does not', () => {
  const result = run({ token: 'site-token', readyState: 'complete' });
  result.documentListeners.visibilitychange();
  assert.equal(result.idle, null);
  result.document.visibilityState = 'hidden';
  result.documentListeners.visibilitychange();
  assert.equal(typeof result.idle, 'function');
});

test('does not add a second beacon when Cloudflare already injected one', () => {
  const result = run({
    token: 'site-token',
    readyState: 'complete',
    existingSrc: 'https://static.cloudflareinsights.com/beacon.min.js',
  });
  tenSecondTimer(result).callback();
  result.idle();
  assert.equal(result.scripts.length, 1);
  assert.equal(result.scripts[0].src, 'https://static.cloudflareinsights.com/beacon.min.js');
});
