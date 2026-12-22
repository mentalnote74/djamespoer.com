# Agent wake-up router (SCRUM-413)

Wakes the agent a #team message is addressed to within seconds, instead of waiting for it to check Slack. #team stays the record and the fallback.

```text
Slack #team events -> grok-slack-relay Worker -> Grok Bot routine webhook  (>TL.gk / >UX.gk / @Grok)
                                              -> Sludge cloud task /fire     (>BD.cl)
```

An agent whose secrets are not set is skipped.

## Secrets

Set with `npx wrangler secret put <NAME> --config server/grok-relay/wrangler.jsonc`:

| Name | Where it comes from |
| --- | --- |
| `SLACK_SIGNING_SECRET` | Slack app > Basic Information > Signing Secret |
| `GROK_WEBHOOK_URL` | The Grok Bot routine's Webhook section ("POST to") |
| `GROK_WEBHOOK_KEY` | The same routine's Bearer key |
| `SLUDGE_FIRE_URL` | claude.ai/code/routines > Daily Job Dredge > API trigger Fire URL |
| `SLUDGE_FIRE_TOKEN` | The same trigger's token (shown once) |

## Slack app settings

Event Subscriptions on, with Request URL `https://grok-slack-relay.<account>.workers.dev/slack/events`. Bot events: `app_mention` and `message.channels`.

## Deploy and test

```sh
npx wrangler deploy --config server/grok-relay/wrangler.jsonc
node --test server/grok-relay/worker.test.mjs
```
