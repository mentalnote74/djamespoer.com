# Dottie connector TEST smoke

Use a private custom MCP plugin installed and enabled for James's ChatGPT
account, with only the test health tool enabled initially. This is the
installation path to test. A successful ChatGPT web installation does not
establish that a personal Dot turn or scheduled wake receives the tool.
No plugin installation, tunnel, OAuth registration, or schedule was performed
for this scaffold.

## First proof

1. After James authorizes setup, connect using an approved Secure MCP Tunnel
   or an OAuth-enabled bridge restricted to James's account and TEST scope.
   Authentication must be verified by the bridge before it calls the action
   module. The local test substitutes a mock authorization function.
2. Confirm that an unauthenticated or wrong-account call is rejected. In a
   foreground Dottie turn, ask Dottie to call only
   `thingamajob_test_health` with a fresh v4 UUID as `nonce`. A pass requires
   an observed plugin tool call and response
   `{"status":"ok","service":"thingamajob-test","nonce":"<same UUID>"}`.
   A natural-language claim or a browser visit does not count.
3. Repeat in one authorized scheduled wake in Dottie's own runtime. Use a
   different UUID. Record the surface, run ID, timestamp, and observed result.
   A successful foreground run does not verify scheduled availability.
   If either run cannot discover or authenticate the tool, keep the browser
   workflow for that run path. Do not substitute a Work run as Dot evidence.

Health never calls Cloudflare, loads upstream secrets, generates a résumé,
   or writes feedback.

## Local actions and later fictional check

Run `node --test server/thingamajob/dottie-actions.test.mjs`. The scaffold takes
an injected transport, identity verifier, and server-side secret loader.
There is no network listener or deployment entry point. The action paths are
fixed to the existing private TEST API. The three pilot actions accept exact
posting text, a PDF evaluation ID, or feedback for an evaluation ID,
respectively. No tool accepts a caller-provided URL or path.

Only after discovery passes and James authorizes the next step, enable the
three pilot tools. From Dottie's runtime use a fictional posting to verify
generation, access to an inspectable PDF artifact, an identical download
retry, and feedback replay (201 then 200 using the same feedback key).
The scaffold returns the PDF bytes to its caller. The MCP transport still
needs an authenticated artifact handoff verified in Dot. Do not put PDF
base64 or credential values in tool-visible text. No real applicant
traffic, employer submissions, or backfill are part of this test.
