# Thingamajob private Linux connector

Use one Linux VM with systemd 247+, Node 22 or 24 at /usr/bin/node, npm, curl, unzip,
sha256sum and outbound HTTPS. No inbound application ports, public route, DNS change
or second plugin. Keep remote administration private. This directory provisions no hosting.

## Offline checks

From this directory run `sh test.sh`. This stages the same module layout as the service,
uses fake credentials, and runs the stdio and action tests. No live tunnel is started.

## Installation

Review the checkout and run `sudo sh server/dottie-tunnel/install.sh` from the repo root.
It verifies the [v0.0.23 release](https://github.com/openai/tunnel-client/releases/tag/v0.0.23)
for x86_64 or aarch64 before extracting. The unit is installed but left stopped.
On an update, stop the old unit first and start it after installation.

Provision root-owned mode 0600 files under /etc/dottie (0700) through the host's
secret manager or a private, non-recorded administrative terminal. Use the existing
tunnel identifier in tunnel-id, the existing scoped Cloudflare Access pair in access-id
and access-secret, and the existing worker credential in resume-token. The owner enters
the OpenAI tunnel runtime key into runtime-key. Never put values in arguments, tickets,
shell history or logs. For interactive entry from a root shell with tracing off:

```sh
umask 077
systemd-ask-password 'OpenAI tunnel runtime key' > /etc/dottie/runtime-key
test -s /etc/dottie/runtime-key
```

The service reads systemd credentials. Only the tunnel client needs the runtime key.
Its profile references an environment variable. Health listens on loopback only.
The private bridge uses the existing worker's authorization and generation limits.
The desktop's optional one-run gate is unset in live PROD. A host-local marker would
not survive host replacement reliably. Do not use this unit for gated experiments.

## Controlled cutover

1. Keep Windows live through provisioning. Verify all five files are present and
   nonempty without printing them. Have Dottie pause calls. Record the current Windows
   task state. Prevent automatic relaunch during the exclusive test by temporarily
   disabling the task immediately before stopping it. Keep the files for rollback.
2. Run `sudo systemctl start dottie-tunnel`. Check `systemctl is-active dottie-tunnel`
   and run the following as root after the first successful poll.

```sh
/opt/dottie/tunnel-client health --url-file /run/dottie-tunnel/health.url --require-control-plane-poll
```

3. Check all seven tools through the existing plugin and call PROD health once with
   a new UUID v4. Require PROD, ok and the echoed nonce. Enable the unit at boot with
   `sudo systemctl enable dottie-tunnel`, reboot the host, then repeat the checks with
   a different UUID. Confirm Windows stayed off. Leave its task disabled on success.
4. On any failure stop and disable the Linux unit first, then enable and start the
   Windows task named Dottie Thingamajob Tunnel. Check the control-plane poll and
   health. Report the failing phase without credentials or private payloads.
   Resume team calls only after one path is verified.

Systemd restarts the process after 30 seconds on exit. Host reclamation, network loss
and credential revocation require separate operator recovery.
