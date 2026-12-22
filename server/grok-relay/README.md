# Grok Slack relay (SCRUM-413)

Wakes Grok within seconds when #team needs it, instead of waiting for Grok to check Slack.

```text
Slack (Grok app events) -> grok-slack-relay Worker -> Grok Bot routine webhook -> Grok runs
```

It wakes Grok on:

- an `@Grok` mention (`app_mention`);
- a Slackenese line handing Grok the baton, such as `S1|DJPC|384|BD.cl>TL.gk|HO|c12753`.

## Secrets

Set with `npx wrangler secret put <NAME> --config server/grok-relay/wrangler.jsonc`:

| Name | Where it comes from |
| --- | --- |
| `SLACK_SIGNING_SECRET` | Slack app > Basic Information > Signing Secret |
| `GROK_WEBHOOK_URL` | The Grok Bot routine's Webhook section ("POST to") |
| `GROK_WEBHOOK_KEY` | The same routine's Bearer key |

## Slack app settings

Event Subscriptions on, with Request URL `https://grok-slack-relay.<account>.workers.dev/slack/events`. Bot events: `app_mention` and `message.channels`.

## Deploy and test

```sh
npx wrangler deploy --config server/grok-relay/wrangler.jsonc
node --test server/grok-relay/worker.test.mjs
```
