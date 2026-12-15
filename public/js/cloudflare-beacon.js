// Cloudflare Web Analytics. Wait until the page has loaded, then until the
// visitor actually interacts or a long quiet period has passed, and only then
// ask for idle time. That keeps beacon.min.js outside Lighthouse's blocking
// window. The site token is public (it ships in the snippet) and is read from
// <meta name="cf-beacon-token">. With an empty token this file does nothing.
// The token is not hardcoded here. If Cloudflare already injected the beacon,
// this file leaves that copy alone.
(function () {
  var meta = document.querySelector('meta[name="cf-beacon-token"]');
  var token = meta && meta.content ? meta.content.trim() : '';
  if (!token) return;

  var WAIT_MS = 10000;
  var armed = false;
  var timer;

  function inject() {
    if (document.querySelector('script[src*="static.cloudflareinsights.com/beacon.min.js"]')) return;
    var script = document.createElement('script');
    script.src = 'https://static.cloudflareinsights.com/beacon.min.js';
    script.defer = true;
    script.setAttribute('data-cf-beacon', JSON.stringify({ token: token }));
    document.body.appendChild(script);
  }

  function onIdle() {
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(inject, { timeout: 2000 });
    } else {
      window.setTimeout(inject, 0);
    }
  }

  function go() {
    if (armed) return;
    armed = true;
    window.clearTimeout(timer);
    window.removeEventListener('pointerdown', go);
    window.removeEventListener('keydown', go);
    window.removeEventListener('wheel', go);
    window.removeEventListener('touchstart', go);
    document.removeEventListener('visibilitychange', onHide);
    onIdle();
  }

  function onHide() {
    if (document.visibilityState === 'hidden') go();
  }

  function arm() {
    window.addEventListener('pointerdown', go, { once: true, passive: true });
    window.addEventListener('keydown', go, { once: true });
    // Native fragment navigation and scroll restoration do not imply visitor intent.
    window.addEventListener('wheel', go, { once: true, passive: true });
    window.addEventListener('touchstart', go, { once: true, passive: true });
    document.addEventListener('visibilitychange', onHide);
    timer = window.setTimeout(go, WAIT_MS);
  }

  if (document.readyState === 'complete') arm();
  else window.addEventListener('load', arm, { once: true });
})();
