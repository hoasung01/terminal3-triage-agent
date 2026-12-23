// Terminal 3 ADK connection + agent registration.
// Needs Ito's T3 API key (the private key of the ETH wallet he registers
// with at https://www.terminal3.io/claim-page). Provide it ONLY via the
// secure form / environment variable T3N_API_KEY — never in chat or git.
import { appendFileSync, chmodSync, existsSync } from "node:fs";
import {
  T3nClient, loadWasmComponent, createEthAuthInput, toBaseUnits,
  eth_get_address, metamask_sign, fetchTrustedManifest, setEnvironment,
} from "@terminal3/t3n-sdk";

const key = process.env.T3N_API_KEY;
if (!key) {
  console.error("Missing T3N_API_KEY. Claim a key at https://www.terminal3.io/claim-page (work email, issued instantly, shown once), then export T3N_API_KEY via the secure form.");
  process.exit(2);
}

setEnvironment(process.env.T3N_ENV === "production" ? "production" : "sandbox");
const address = eth_get_address(key);
const client = new T3nClient({
  trustAnchor: await fetchTrustedManifest(process.env.T3N_ENV === "production" ? "production" : "sandbox"),
  wasmComponent: await loadWasmComponent(),
  handlers: { EthSign: metamask_sign(address, undefined, key) },
});
await client.handshake();
const did = await client.authenticate(createEthAuthInput(address));
console.log("Connected as:", did);

if (process.argv[2] === "setup") {
  // Organisation -> agent -> fund, per docs.terminal3.io
  // /developers/adk/get-started/create-organisation (checked 2026-12-20).
  // Organisation creation is NOT idempotent, so reuse ORG_DID / myOrgs()
  // first and only create when none exists. Agent creation likewise:
  // skip when AGENT_DID is already set. The agent apiKey is shown once;
  // it is written to ./.env (gitignored, mode 0600), never printed.
  let orgDid = process.env.ORG_DID;
  if (!orgDid) {
    const mine = (await client.myOrgs()).map((d) => d.value);
    orgDid = mine[0];
    if (orgDid) console.log("Reusing existing organisation:", orgDid);
  }
  if (!orgDid) {
    orgDid = (await client.createOrganisation("Issue Triage Agent")).value;
    console.log("Created organisation:", orgDid);
  }
  let agentDid = process.env.AGENT_DID ?? process.env.T3_AGENT_DID;
  if (!agentDid) {
    const agent = await client.createAgent(orgDid, "issue-triage-agent");
    agentDid = agent.agentDid.value;
    if (!existsSync(".env")) appendFileSync(".env", "", { mode: 0o600 });
    appendFileSync(".env", `ORG_DID=${orgDid}\nAGENT_DID=${agentDid}\nAGENT_API_KEY=${agent.apiKey}\n`);
    chmodSync(".env", 0o600);
    console.log("Created agent:", agentDid, "(apiKey saved to .env, not printed)");
  } else {
    console.log("Agent already exists:", agentDid);
  }
  if (process.argv.includes("--fund-agent")) {
    // 5 credits from Ito's own balance (org balance starts at zero;
    // do NOT use initialCredits, which draws on the org).
    await client.fundAgent(agentDid, toBaseUnits(5));
    console.log("Funded agent with 5 credits");
  } else {
    console.log("Re-run with --fund-agent to fund the agent with 5 credits.");
  }
  console.log(`export ORG_DID="${orgDid}" AGENT_DID="${agentDid}"`);
}

if (process.argv[2] === "register") {
  // Public agent registration (verification is manual, 1-2 business days,
  // so register by 2026-12-22). Exact register surface to confirm against
  // docs.terminal3.io once authenticated; keep metadata in one place:
  const metadata = {
    name: "issue-triage-agent",
    description: "Triages GitHub issues into a validated verdict (category, priority, labels, next action) without exposing private repo data.",
    tags: ["issue-triage", "github", "developer-tools"],
    api_endpoint: process.env.AGENT_API_ENDPOINT ?? "http://localhost:8787/triage",
  };
  console.log("Register metadata prepared:", JSON.stringify(metadata, null, 2));
  console.log("Next: call the ADK agents.register surface with this metadata and save the returned agentDid (did:t3n:agent:...) to .env as T3_AGENT_DID.");
}
