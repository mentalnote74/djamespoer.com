// The full stylesheet is linked as media=print so it cannot block first paint.
// Apply it once the file has arrived. This is an external script because the
// site Content Security Policy does not allow an onload attribute.
for (const link of document.querySelectorAll('link[data-public-styles]')) {
  const apply = () => {
    link.media = 'all';
  };
  if (link.sheet) {
    apply();
    continue;
  }
  link.addEventListener('load', apply, { once: true });
  link.addEventListener('error', apply, { once: true });
  // A file that finished before this deferred script ran will not fire load again.
  window.setTimeout(apply, 1500);
}
