// Test-only resolver for `node --import ./scripts/node-ts-resolve.mjs --test ...`.
//
// Server code shares site modules such as src/app/content/application-intro.ts.
// Those modules use extensionless relative imports ('./campaign-path'), which
// Angular and Wrangler's bundler resolve to './campaign-path.ts'. Node does not,
// so a relative import that is not found is retried once with '.ts'.
import { registerHooks } from 'node:module';

const isRelative = (specifier) => specifier.startsWith('./') || specifier.startsWith('../');
const hasExtension = (specifier) => /\.[cm]?[jt]s$/.test(specifier);

registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (error) {
      if (error?.code !== 'ERR_MODULE_NOT_FOUND' || !isRelative(specifier) || hasExtension(specifier)) {
        throw error;
      }
      return nextResolve(specifier + '.ts', context);
    }
  },
});
