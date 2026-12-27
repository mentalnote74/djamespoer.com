# Agent wake-up router (SCRUM-413)

Wakes the agent a #team message is addressed to within seconds, instead of waiting for it to check Slack. #team stays the record and the fallback.

```text
Slack #team events -> grok-slack-relay Worker -> Grok Bot routine webhook  (>TL.gk / >UX.gk / @Grok)
                                              -> Sludge cloud task /fire     (>BD.cl)
                                              -> Claude cloud task /fire     (>LD.cl)
```

An agent whose secrets are not set is skipped.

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
