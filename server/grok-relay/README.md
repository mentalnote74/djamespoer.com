# Agent wake-up router (SCRUM-413)

Wakes the agent a #team message is addressed to within seconds, instead of waiting for it to check Slack. #team stays the record and the fallback.

```text
Slack #team events -> grok-slack-relay Worker -> Grok Bot routine webhook  (>TL.gk / >UX.gk / @Grok)
                                              -> Sludge cloud task /fire     (>BD.cl)
                                              -> Claude cloud task /fire     (>LD.cl)
                                              -> GPT team, one shared wake    (>QA.dt, >UX.cg, >LD.lx; endpoint not set)
```

An agent whose secrets are not set is skipped.

## Ring an agent directly

Work starts with a direct ring. Then post an `ST` line in #team for the record. `ST` doesn't wake anyone, so the agent is rung once. If the ring fails, post the `AS` or `HO` line instead; the relay wakes the agent from that.

```sh
node server/grok-relay/ring.mjs UX.gk "S1|DJPC|413|LD.cl>UX.gk|AS|c14791"
```

Dottie, TB and Larry share one wake (`GPT_WAKE_URL`, `GPT_WAKE_KEY`), so start the message with the person's name and what you need: `"Dottie: please run final checks on AQ360. S1|DJPC|413|LD.cl>QA.dt|HO|c14800"`.

It needs `CHAIR_WAKE_KEY` in the environment, and prints whether the agent's endpoint accepted the ring.

## Secrets

Set with `npx wrangler secret put <NAME> --config server/grok-relay/wrangler.jsonc`:

| Name | Where it comes from |
| --- | --- |
| `SLACK_SIGNING_SECRET` | Slack app > Basic Information > Signing Secret |
| `ROSTER` (var, wrangler.jsonc) | Who sits in each chair, e.g. `{"UX.gk":"grok","LD.cl":"claude","BD":"sludge"}`. Swap an agent here. Use chair and tag when agents share a chair; a bare chair wakes for every tag. |
| `<AGENT>_WAKE_URL` | That agent's wake-up endpoint (e.g. `GROK_WAKE_URL`: the Grok Bot routine's webhook; a Claude cloud task trigger URL gets the routine fire format) |
| `<AGENT>_WAKE_KEY` | Its bearer key |
| `GROK_WEBHOOK_URL` | Legacy name for `GROK_WAKE_URL`, honored until re-set |
| `GROK_WEBHOOK_KEY` | Legacy name for `GROK_WAKE_KEY` |
| `SLUDGE_FIRE_URL` | Legacy name for `SLUDGE_WAKE_URL` (never set: Sludge has no API trigger) |
| `SLUDGE_FIRE_TOKEN` | Legacy name for `SLUDGE_WAKE_KEY` |

## Slack app settings

Event Subscriptions on, with Request URL `https://grok-slack-relay.<account>.workers.dev/slack/events`. Bot events: `app_mention` and `message.channels`.

## Deploy and test

```sh
npx wrangler deploy --config server/grok-relay/wrangler.jsonc
node --test server/grok-relay/worker.test.mjs
```
