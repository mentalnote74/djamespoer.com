# SCRUM-80 identity and workspace ownership

Current canonical truth/QA policy and protected consumer boundary:
[canonical-truth.md](canonical-truth.md). Earlier sections below preserve foundation history.

Server-only foundation. Angular imports none of this directory. The SCRUM-80 checkpoint had no Worker entry point. Coach has now authorized the bounded SCRUM-81 read-only entry slice below; R2, evidence intake, claim/UNKNOWN implementation and public provisioning routes remain absent.

## Trust boundary

`createAccessIdentityAdapter` verifies the `Cf-Access-Jwt-Assertion` signature with jose 6.2.12 and the configured Access application's trusted JWKS. Issuer and audience are server configuration; keys come only from that issuer's `/cdn-cgi/access/certs`, not JWT-supplied URLs. Only RS256 human application tokens with valid required claims/time are accepted. Service/org tokens and unknown/unprovisioned subjects do not receive workspace authority. Validated email is never an actor lookup key.

`createWorkspaceAuthorizer` composes identity verification with D1-backed membership checks. Request bodies, query parameters, cookies, user-email/actor/workspace/role headers and signed role claims do not set the internal actor or owner. The workspace argument is an untrusted requested target: the joined database query must authorize it. The operation is a constant selected by the server handler, never a request-selected privilege.

`authorizeWorkspace` requires active actor, membership and workspace. Owner operations additionally require the actor to be that workspace's recorded owner. A member/admin/recruiter claim cannot become candidate ownership. Identity/scope objects are frozen and issued objects are recognized through private WeakSet/WeakMap state; serialized/cloned/request-created objects are not capabilities.

`recheckWorkspace` reads fresh authority. Future writes must ALSO use `mutationAuthorization(scope, requiredOperation)` inside their committing SQL and check its affected-row outcome. Owner-only writes require an owner grant explicitly; a preflight read alone does not prevent revocation races. The predicate checks active membership/current ownership and verified token expiry at commit. Later multi-statement business operations must not commit dependent writes if that guarded operation does nothing; their transaction design belongs to later stories.

## Identity-only D1 records and trusted provisioning

`identity.sql` defines only actors `(issuer, subject)`, workspaces with owner references, and active memberships. Unique/foreign-key constraints prevent duplicate external mappings and orphan relationships. It is not a LoT schema and has not been applied to a Cloudflare database.

`provisionTwoOwners` accepts exactly two distinct, trusted operator bindings, each containing issuer, Access subject, internal actor ID and workspace ID. Its six plain inserts execute in one D1 batch. It does not upsert/reassign existing identities, infer ownership from email, or accept a browser request. Duplicate or partially conflicting provisioning rolls back. No live bindings, subjects, accounts, credentials or career facts are stored in the repository.

For the eventual live setup, James must establish the Thingamajob Access application/team issuer and audience, then securely verify the two humans' Access subjects and supply private operator bindings: James -> James workspace; Erica -> Erica workspace. Do not paste tokens/private identifiers into Jira or public files. Access subjects can change if a user is removed/re-added; do not fall back to matching email or silently rebind. A changed subject must fail closed until trusted reprovisioning is deliberately approved.

Cloudflare Access authenticates; D1 authorizes. Access policy changes/logout and token validity are separate from Thingamajob membership revocation. Revoking the D1 actor/membership/workspace blocks subsequent checks/guarded writes even while an otherwise valid Access token remains unexpired.

No live Access policy, D1 resource, owner binding or protected deployment was provisioned in SCRUM-80. Wiring/deployment/resources are SCRUM-81; live owner verification remains necessary when those exist. The current public portfolio is not newly Access-protected by this commit.

## Verification

```powershell
npm.cmd run check:thingamajob
npm.cmd run test:thingamajob
```

Tests use real locally signed JWTs with fictional subjects and an in-memory SQLite database executing the identity SQL/query/predicate/batch behavior. They make no authenticated Cloudflare requests, do not contain James/Erica career facts and do not establish deployed D1 integration. Node's TypeScript execution follows the current Node 24 toolchain. A future Worker bundler must include jose; it is a root development dependency used by server code, not Angular.

The library logs nothing. Authentication/authorization failures return safe errors without tokens, subjects, email, private SQL or provider diagnostics. Trusted provisioning errors must remain operator-side; a future Worker boundary must never serialize raw infrastructure exceptions.

References: [Cloudflare JWT validation](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/), [human versus service application tokens](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/application-token/), [D1 transactional batches](https://developers.cloudflare.com/d1/worker-api/d1-database/).

## SCRUM-81 first entry slice (local checkpoint only)

`worker.ts` exports a standard Worker fetch handler with one read-only route:
`GET /api/thingamajob/workspaces/<workspaceId>/access`.
It verifies Access and queries D1 for active owner authority, then returns only
`{ "authorized": true, "operation": "owner" }`. It writes nothing and returns no identity, provider identifier, career content or evidence.

Server bindings required: `ACCESS_ISSUER`, `ACCESS_AUDIENCE`, and `IDENTITY_DB` (D1 with the SCRUM-80 identity tables and trusted owner provisioning). No request value supplies these bindings. Missing configuration returns 503; authentication/authorization failures return generic 403. Unsupported paths/methods return JSON 404/405. All responses are non-cacheable. The handler has no static asset binding, CORS grant, provisioning endpoint or logging.

The existing root `wrangler.jsonc` continues to deploy only the public portfolio. It does not deploy this entry point. A separate protected API deployment with separate test/live resources must be configured before a real check; do not point this standalone handler at the public portfolio's catch-all route. Its Access policy must cover the API path and alternative origins; JWT verification remains mandatory even for direct-origin requests. No deployment name, hostname, resource ID or owner subject has been guessed.

First live check, once that setup exists: through an authenticated human session, request the access route for that person's provisioned workspace and expect JSON 200; request the other owner's workspace and expect generic JSON 403. Repeat for the other owner. Missing/forged identity must not produce SPA HTML. Actual owner identifiers/tokens stay private. These results would supply SCRUM-80 live integration evidence organically; failures in identity/owner provisioning return to SCRUM-80 before expanding SCRUM-81.

Local verification: 28/28 identity/entry tests and strict TypeScript check pass. Entry tests use real signed fictional JWTs and the actual identity SQL in SQLite, not deployed Access/D1. No live integration success is claimed. The accepted entry checkpoint installed no new packages.

The next runtime setup slice adds pinned development-only Wrangler 4.150.0 and a separate test/live configuration template, with workers.dev/preview URLs disabled and no static assets. Its bundle-only dry run passes (39.15 KiB / 10.85 KiB gzip). Actual deployment/Access/D1/owner setup remains blocked on operator configuration; no Cloudflare resource or policy has been changed. See [runtime-setup.md](runtime-setup.md). R2, broader schemas, writes/retry/reconciliation and the rest of SCRUM-81 remain deferred.

## Dottie résumé API pilot

The pilot is restricted to the TEST Worker at `https://api-test.djamespoer.com`.
Bind a dedicated, private TEST R2 bucket as `DOTTIE_RESUMES`, with an R2
lifecycle rule expiring `dottie-resumes/v1/` objects after seven days. Use a
random 32-byte base64url value for the `THINGAMAJOB_DOTTIE_TOKEN` Worker
secret and inject it through Dottie's approved secret store. The client
also needs the TEST host's approved machine access if Cloudflare Access
protects the route. Leave public sharing and alternate worker hosts disabled.

- `POST /api/thingamajob/test/v1/resumes` accepts a JSON posting
  (`{"method":"text","text":"..."}`), a public HTTPS posting URL
  (`{"method":"url","url":"..."}`), or a multipart document under `file`
  (TXT, Markdown, HTML or DOCX, up to 1 MB).
- Every request needs `Authorization: Bearer <secret>`. For POST, generate
  and persist a v4 UUID as `Idempotency-Key` before sending. Use one key per
  exact requisition input. It is the stable evaluation and download ID.
- Optional `X-Thingamajob-Campaign-Tag` accepts an approved opaque v4 UUID for
  the requisition. Keep its mapping private. The tag never appears in the PDF.
  The PDF links to the application's issued `https://djamespoer.com/c-<code>`.
  Unassigned PDFs use a stable code per artifact and channel (website, shared brief or Dottie).
  No new link uses `utm_` parameters. Previously issued links stay valid.
- Success is an actual PDF attachment with `X-Thingamajob-Resume-Id`.
  If POST times out or returns a recoverable error, call
  `GET /api/thingamajob/test/v1/resumes/<id>` with the same credential.
  Recoverable JSON errors carry `evaluationId`, `downloadPath` and
  `retryable`. GET can finalize an already validated PDF checkpoint after a
  delivery failure and all successful GETs return the committed bytes. GET
  never calls the evaluator, résumé model or Library of Truth. A pending
  result returns 409. If GET returns 404 and POST reported a pre-generation
  transient failure, retry POST with the same key, body and tag. A terminal
  422 or 409 needs review. Never open a new evaluation automatically.
- Use the fictional upload, mocked model and R2 adapter in
  `jd-resume.test.mjs` for a local regression check. A live pilot must
  independently compare the exact JD and actual PDF with Dottie's already
  pinned and verified canonical snapshot. Hold employer release if the audit
  cannot match scope, dates, durations and supported required evidence.

The private pilot bucket stores PDF bytes, validated content and campaign
metadata for recovery. It also stores the matching owner report separately.
There is no public brief, raw provider output, or public report route.

### Dottie feedback on a generated PDF

After inspecting a completed PDF, send
`POST /api/thingamajob/test/v1/resumes/<evaluationId>/feedback` using Dottie's
existing bearer credential, `Content-Type: application/json`, and a **new**
v4 UUID as `Idempotency-Key` for this feedback note. Use the original PDF's
`X-Thingamajob-Resume-Id` as `evaluationId`.

```json
{
  "feedback": "The exported project bullet named the wrong employer. I corrected the employer before submitting.",
  "corrections": [
    {"original": "Built the dashboard at Cedar Studio.", "corrected": "Built the dashboard at Maple Works."}
  ]
}
```

`feedback` is required (1–4,000 characters). `corrections` is optional (up to
12 entries of up to 1,000 characters per field). Use an empty `original` for
an addition or an empty `corrected` for a removal. Send short changed excerpts
and the reasoning needed to reproduce the issue. Keep contact details, full
résumés and postings, and private source IDs out of feedback. Total JSON is
limited to 16 KB.

A 201 confirms a new note. Retrying the same note with the same key returns 200.
Using that key with different content returns 409. Send another note with a new
key for follow-up corrections. The response contains the evaluation and feedback IDs, and proposal receipts
when `LoT proposals` was supplied. Missing, expired and unfinished PDFs cannot accept feedback.

For tuning review, an authorized operator can read the private TEST bucket under
`dottie-resumes/v1/<evaluationId>/feedback/<feedbackId>.json`. Notes share the
pilot's seven-day object lifecycle. Résumé edit notes are collected for manual
tuning and never enter GA, the model input or the generated PDF.

### Private owner report and LoT proposals

For a newly generated and committed PDF, Dottie can fetch
`GET /api/thingamajob/test/v1/resumes/<evaluationId>/owner-report` behind the
same TEST Access policy and bearer credential. The route checks the run's
server-bound workspace and returns the normalized posting, canonical snapshot
digest and validated evaluation with its original evidence and gap findings.
It reads only the saved private report and PDF existence. It does not call
the model, read D1 or refresh the LoT. Older PDFs without a saved report
cannot reconstruct one. Report findings are not embedded in the PDF.
Compare the digest to the pinned snapshot before the private audit.

The optional JSON field **`LoT proposals`** on the feedback POST accepts up
to four single-claim entries using a pre-registered evidence ID and locator:

```json
{
  "feedback": "Fictional résumé editing note.",
  "LoT proposals": [
    {
      "statement": "A fictional accessibility prototype exercised a form flow.",
      "sourceId": "existing-test-evidence-id",
      "locator": "Fictional evidence, page 1",
      "jamesContribution": "Reviewed keyboard interaction.",
      "agentContribution": "Implemented the prototype.",
      "stage": "prototype"
    }
  ]
}
```

The stage must be `planned`, `prototype` or `shipped`. It remains part of the
proposed statement. Source evidence must already exist in the configured TEST
workspace. Provision and bind a dedicated active non-owner member actor with
issuer `thingamajob:dottie:test` as `DOTTIE_LOT_PROPOSER_ACTOR` using the
existing operator-controlled TEST database. The route uses the fixed
`TEST_REFERENCE_WORKSPACE`. A human owner or another workspace's evidence
cannot be used to grant this pilot proposal authority.

The existing owner review sees the proposed claim, its source/locator,
James and agent attributions, and the linked evaluation ID. Only the existing
owner decision can accept, correct or reject it. The feedback object retains
the edit notes and a digest for idempotency. Original proposal content goes
directly to the existing pending proposal model. A retry with the same
feedback key and body reuses the same proposal IDs. If a batch stops partway,
the response includes the completed receipts and retry resumes with the
same key. Pending proposals do not alter canonical claims, trigger a snapshot
refresh or appear in the employer PDF.

The proposal shape is shared by agent adapters through
`agent-lot-proposals.ts`. The adapter supplies trusted agent identity and an
optional source-run reference. Only a résumé feedback adapter needs a résumé
evaluation ID. Other agent feeds can submit to the same existing LoT proposal
and owner-review model using their own scoped identity and source reference.
Enabling a client requires configuring its authorization separately.

### Private evaluator guidance

Use an existing reviewed LoT claim with the current usage marked
`private_only`. After owner approval, configure the TEST Worker's
`JD_PRIVATE_GUIDANCE` secret with an array of approved mappings. For example,
`[{"proposalId":"<private-proposal-id>","revision":2,"rule":"shipped_evidence"}]`.
The reference workspace and exact usage revision are checked on every new
evaluation. A superseded claim or changed usage revision stops steering.
Unmapped `private_only` items remain excluded.

Supported rules are `shipped_evidence`, `precise_attribution` and
`transferable_evidence`. They steer which verified evidence the evaluator
considers and presents. The provider receives fixed wording and the normal
canonical evidence, without the note text or private ID. Neither the rule
nor the note supplies a candidate fact or relaxes evidence requirements.

The note is shown separately on the owner review and on an authorized
Dottie owner report for its matching run. The Dottie report keeps the notes
used for that run, separate from the PDF. Public results, shared cards,
résumé generation, diagnostics and LoT evidence exports do not carry note
text. No private record is enabled until the approved mapping is configured.

### Reviewed assessment feedback (SCRUM-406)

Only the private résumé evaluator reads this optional revision. No rule is active by default.
After the final audit, use the existing feedback action with its original evaluation ID,
one stable v4 feedback ID per lesson and the following format in the feedback string.

```text
assessment_guidance:{"criterion":"workflow ownership","before":"Ranked a general process description first","corrected":"Look for explicit approval responsibility","refs":["example-ref"],"rule":"approval_controls"}
```

Keep the criterion short. Include only private evidence references. Keep presentation edits
and factual proposals in separate requests. An unchanged retry uses the same ID and body.
One saved draft cannot activate a rule. Do not delay submission for feedback.

1. Locate the exact posting, original private report and digest. Verify the referenced evidence,
   contributor, scope and corrected reasoning. For historical audits use only verified original
   records. Missing or expired sources stay unresolved. Never create a new run to stand in for one.
2. Before the seven-day lifecycle expires, review the stored private feedback objects under
   the existing access controls. Keep accepted decisions and rollback revisions in protected
   operator storage. The compiler trusts operator-supplied inputs. Check provenance first.
3. Run `node scripts/thingamajob-review-guidance.mjs` from repository root with private JSON
   on stdin. Supply a unique revision, records (unaltered private feedback objects), and decisions
   (one object per acceptance containing evaluationId, feedbackId, acceptedBy and rule).
   Allowed rules are approval_controls, current_practice, reusable_patterns, web_operations and framework_alternatives.
   Capture stdout privately. It contains the scoped configuration. Never commit it.
4. Only after review, configure JD_ASSESSMENT_GUIDANCE on the matching Worker. Use a separate
   TEST set for rehearsal. Revision, mode, workspace and LoT digest must match the intended run.
   A stale digest disables this set until re-reviewed. Remove the setting or restore the prior
   approved set to roll back. Existing private LoT guidance continues independently.
5. On identical postings and canonical snapshots, compare the private report's assessmentGuidance
   revision and rules, evidence matches, requirement order, gap accuracy, rendered proof order,
   correction count and turnaround. Check an independent held-out posting. A shortlist change
   alone cannot establish a scoring improvement. Keep role thresholds, scope and attribution intact.

Offline verification in PowerShell uses the repository resolver for child processes too.

```powershell
$env:NODE_OPTIONS = '--import=./scripts/node-ts-resolve.mjs'
npm run test:thingamajob
npm run check:thingamajob
```
