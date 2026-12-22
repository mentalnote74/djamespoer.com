# Dottie connector TEST smoke

Use a private custom MCP plugin installed and enabled for James's ChatGPT
account, with only the test health tool enabled initially. This is the
installation path to test. A successful ChatGPT web installation does not
establish that a personal Dot turn or scheduled wake receives the tool.
The health-only stdio endpoint is `server/thingamajob/dottie-health-mcp.mjs`.
No plugin installation, tunnel, or schedule has been performed.

## First proof

1. In OpenAI Platform, sign in to James's organization and open Settings →
   Organization → Tunnels. Select or create a private TEST tunnel associated
   only with the ChatGPT account/workspace where Dottie runs. The operator needs
   Tunnels Read + Manage to create it and Tunnels Read + Use to connect. Run
   the official tunnel client on the private host with a restricted runtime key
   supplied through its secret environment. Use a stdio profile whose MCP
   command is `node <absolute-path>/server/thingamajob/dottie-health-mcp.mjs`.
   Check the profile with `tunnel-client doctor` and verify readiness.
2. In that account's ChatGPT Plugins, choose Add custom MCP server → Tunnel.
   Select the same tunnel and create a private personal plugin named
   Thingamajob Dottie TEST. Keep it private to James. Use the authenticated
   OpenAI account/tunnel access boundary and verify another unauthorized
   context cannot invoke it. The server listens only on the trusted tunnel
   process's stdin/stdout. It has no network listener and it does not itself
   authenticate ChatGPT users.
3. Confirm that an unauthenticated or wrong-account call is rejected. In a
   foreground Dottie turn, ask Dottie to call only
   `thingamajob_test_health` with a fresh v4 UUID as `nonce`. A pass requires
   an observed plugin tool call and response
   `{"status":"ok","service":"thingamajob-test","nonce":"<same UUID>"}`.
   A natural-language claim or a browser visit does not count.
4. Repeat in one authorized scheduled wake in Dottie's own runtime. Use a
   different UUID. Record the surface, run ID, timestamp, and observed result.
   A successful foreground run does not verify scheduled availability.
   If either run cannot discover or authenticate the tool, keep the browser
   workflow for that run path. Do not substitute a Work run as Dot evidence.

Health never calls Cloudflare, loads upstream secrets, generates a résumé,
or writes feedback.

## Local actions and later fictional check

Run `node --test server/thingamajob/dottie-health-mcp.test.mjs server/thingamajob/dottie-actions.test.mjs`.
The health transport advertises no upstream tool. The separate action scaffold
takes an injected transport, identity verifier, and server-side secret loader. The action paths are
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

For the fictional PDF proof, the proposed offline path is a private artifact
folder on the computer James explicitly connects to Dottie. The bridge will
save the Worker response as `<evaluationId>.pdf` and return the evaluation ID,
filename, size, and SHA-256 only. Dottie must open the file on that connected
computer and hash the bytes independently, including on retry. The local
fixture proves disk round-trip, PDF parsing, and matching hashes. Dot's access
to that folder is still unverified. If the scheduled wake cannot access the
computer, select and verify a private file connector before enabling that path.

The tunnel deadline is 120 seconds and the Worker may exceed it during paid
generation. Treat asynchronous acceptance with polling by evaluation ID as
a separate requirement before enabling generation through the tunnel. A
transport timeout is not a reason to spend another evaluation credit.
