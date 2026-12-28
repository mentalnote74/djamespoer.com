import { readFileSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { createProductionBridge } from '../thingamajob/dottie-prod-bridge.mjs';

export function credential(name) {
  const dir = process.env.CREDENTIALS_DIRECTORY || '/run/credentials/dottie-tunnel.service';
  if (!dir || !isAbsolute(dir)) throw new Error('Missing credential directory');
  const value = readFileSync(join(dir, name), 'utf8').trim();
  if (!value || /[\r\n\0]/.test(value)) throw new Error('Invalid service credential');
  return value;
}

export function hostedBridge() {
  const secrets = {
    accessId: credential('access-id'),
    accessSecret: credential('access-secret'),
    resumeToken: credential('resume-token'),
  };
  return createProductionBridge(undefined, undefined, { loadSecrets: async () => secrets });
}
