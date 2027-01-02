import { writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { credential, hostedBridge } from './credentials.mjs';

hostedBridge(); // Fail before polling if a worker credential is missing.
const id = credential('tunnel-id');
if (!/^tunnel_[a-zA-Z0-9_-]+$/.test(id)) throw new Error('Invalid tunnel identifier');
const dir = process.env.RUNTIME_DIRECTORY;
const profile = `config_version: 1
control_plane:
  base_url: "https://api.openai.com"
  tunnel_id: "${id}"
  api_key: "env:DOTTIE_TUNNEL_RUNTIME_KEY"
health:
  listen_addr: "127.0.0.1:0"
admin_ui:
  open_browser: false
log:
  level: info
  format: json
mcp:
  commands:
    - channel: main
      command: "/usr/bin/node /opt/dottie/server/thingamajob/dottie-health-mcp.mjs --systemd-prod"
`;
writeFileSync(join(dir, 'dottie-health.yaml'), profile, { mode: 0o600 });
const child = spawn('/opt/dottie/tunnel-client', [
  'run', '--profile', 'dottie-health', '--profile-dir', dir,
  '--health.url-file', join(dir, 'health.url'),
], {
  env: { ...process.env, DOTTIE_TUNNEL_RUNTIME_KEY: credential('runtime-key') },
  stdio: 'ignore',
});
child.once('exit', code => process.exit(code ?? 1));
