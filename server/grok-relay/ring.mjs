// Rings one agent directly: node ring.mjs <SEAT> "<Slackenese line>"
// Exits with an error unless that agent's endpoint accepted the ring.
const relay = 'https://grok-slack-relay.djamespoer.workers.dev';
const [seat, text] = process.argv.slice(2);
const key = process.env.CHAIR_WAKE_KEY?.trim();

if (!seat || !text) throw new Error('Usage: node ring.mjs UX.gk "S1|DJPC|413|LD.cl>UX.gk|AS|c14791"');
if (!key) throw new Error('CHAIR_WAKE_KEY is not set');

const response = await fetch(`${relay}/wake/${seat}`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    source: 'direct',
    text,
    instruction: 'Act on this line. The work is in the Jira comment it names. Record progress in Jira.',
  }),
});
console.log(`${seat}: ${await response.text()}`);
if (!response.ok) process.exitCode = 1;
