// Cloudflare Web Analytics, after the load event.
// The site token is public (it ships in the snippet) and is read from
// <meta name="cf-beacon-token">. With an empty token this file does nothing.
// The token is not hardcoded here. If Cloudflare already injected the beacon,
// this file leaves that copy alone.
(function () {
  var meta = document.querySelector('meta[name="cf-beacon-token"]');
  var token = meta && meta.content ? meta.content.trim() : '';
  if (!token) return;

  function inject() {
    if (document.querySelector('script[src*="static.cloudflareinsights.com/beacon.min.js"]')) return;
    var script = document.createElement('script');
    script.src = 'https://static.cloudflareinsights.com/beacon.min.js';
    script.defer = true;
    script.setAttribute('data-cf-beacon', JSON.stringify({ token: token }));
    document.body.appendChild(script);
  }

  function afterLoad() {
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(inject, { timeout: 2000 });
    } else {
      window.setTimeout(inject, 0);
    }
  }

  if (document.readyState === 'complete') afterLoad();
  else window.addEventListener('load', afterLoad, { once: true });
})();
