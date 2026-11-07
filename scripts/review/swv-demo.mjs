import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const root = resolve(import.meta.dirname, '../../../scrum-182-swv');
process.chdir(root);
const { createServer } = await import(
  pathToFileURL(resolve(root, 'node_modules/vite/dist/node/index.js')).href
);
const server = await createServer({
  root,
  cacheDir: resolve(import.meta.dirname, '../../tmp/scrum-182-visual/vite-cache'),
  server: {
    host: '127.0.0.1',
    port: 4382,
    strictPort: true,
    headers: {
      'Content-Security-Policy':
        "default-src 'self' blob: data:; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; connect-src 'self' ws://127.0.0.1:4382 ws://localhost:4382; frame-src 'self' http://localhost:4382",
    },
  },
  plugins: [
    {
      name: 'internal-review',
      enforce: 'pre',
      transformIndexHtml: {
        order: 'pre',
        handler: (html) =>
          html.replace(
            '<head>',
            `<head><script>try{localStorage.setItem('portfolio.analytics.internal','1')}catch{}</script>`,
          ),
      },
      configureServer(s) {
        s.middlewares.use((req, res, next) => {
          if (req.url?.startsWith('/__poster')) {
            res.statusCode = 204;
            res.end();
            return;
          }
          next();
        });
        s.middlewares.use('/__review/scroll-parent', (req, res) => {
          res.setHeader('Content-Type', 'text/html');
          res.end(
            `<!doctype html><html><head><title>Controlled embed scroll fixture</title><script>localStorage.setItem('portfolio.analytics.internal','1')</script></head><body style="margin:0;min-height:3000px"><button id="hold">Keep parent focus</button><div id="slot" style="position:absolute;top:300px;left:0;width:900px;height:300px"></div><script>window.mount=()=>{const frame=document.createElement('iframe');frame.src='http://localhost:4382/#swv-embed-stage';frame.title='Local SWV';frame.width=900;frame.height=300;document.querySelector('#slot').append(frame)}</script></body></html>`,
          );
        });
      },
    },
  ],
});
await server.listen();
console.log('INTERNAL isolated SWV review: http://127.0.0.1:4382/#swv-embed-stage');
