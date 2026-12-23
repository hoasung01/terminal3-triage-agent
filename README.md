# Issue Triage Agent — Terminal 3 Build+Scale

Triages GitHub issues into a validated verdict (category, priority P0–P3,
labels, suggested assignee, next action). Built on the Terminal 3 Agent
Developer Kit (`@terminal3/t3n-sdk` 5.49.0): the agent identity lives on
T3 Network (TEE), so triage can run over private repo data without exposing
it. Workflow ported from [issue-triage-minion](https://github.com/hoasung01/issue-triage-minion).

## Run locally (no key needed for the triage API)
```bash
npm install
npm test          # triage verdict test (issue #42 -> bug/P1)
npm start         # POST /triage, GET /dashboard, GET /stats.json on :8787
curl -X POST localhost:8787/triage -H 'content-type: application/json' \
  -H 'x-did: did:t3n:your-did' \
  -d '{"title":"CoinGecko API 429 during pool scan","body":"retry burns quota"}'
```
Every call is attributed to a caller DID from the self-reported `x-did`
header; `/dashboard` and `/stats.json` show total triaged + unique DIDs as
self-reported usage evidence (not verified). Official traction is credit
consumed on T3 Network. The usage log stores only
`{at, did, category, priority}` — issue titles/bodies are never persisted.
See [SPEC.md](SPEC.md) for the locked scope and acceptance tests.

## Connect to Terminal 3 (needs API key)
1. Claim a key at https://www.terminal3.io/claim-page (work email; issued
   instantly, shown once; 1,000 free credits). The key is the private key
   of the ETH wallet you register with — never commit it, never paste in chat.
2. `cp .env.example .env` and set `T3N_API_KEY` via a secure form.
3. `npm run connect` — prints `Connected as: did:t3n:...`
4. `npm run register` — prepares public-agent metadata; verification is
   manual (1–2 business days).

## Status
Scaffold 2026-12-20. Triage API + dashboard verified locally.
Repo: https://github.com/hoasung01/terminal3-triage-agent
Terminal 3 registration completed 2026-12-23 via Email OTP
(`npm run setup:otp`):
- User DID: `did:t3n:018d16904a49a515904a03820a09c89c9e5c7939`
- Organisation DID: `did:t3n:ebf8d5aef56b3d264ec9418ea36608610d14498b`
- Agent DID: `did:t3n:28405d55b4576d0986198eed501ca384fd45dacf`
  (agent apiKey stored locally in `.env`, never committed)
- Manual agent verification pending (1–2 business days).
Traction so far: 0 credits consumed, 0 unique DIDs (honest zero;
dashboard counts are self-reported via `x-did`). Submission deadline
2026-12-24 22:59 VN (DoraHacks).
