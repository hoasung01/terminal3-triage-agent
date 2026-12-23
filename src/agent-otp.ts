// Terminal 3 ADK connection via Email OTP — no private key needed.
// Why: the claimed T3 API key is an ETH private key that the SDK uses to
// sign locally (eth_get_address + metamask_sign); a vault surrogate can
// only be swapped into an HTTP request, it cannot sign. Email OTP auth
// (createEmailOtpAuthInput, SDK >= 5.29) resolves to the SAME DID when
// the email matches the one used at claim-page sign-in, per SDK types.
//
// Usage: T3N_EMAIL=<work email> npm run setup:otp
// The SDK emails a one-time code; getOtpCode reads it from stdin here so
// the operator types it interactively. Never log or commit the code.
import { appendFileSync, chmodSync, existsSync } from "node:fs";
import { createInterface } from "node:readline";
import {
  T3nClient, loadWasmComponent, createEmailOtpAuthInput, toBaseUnits,
  fetchTrustedManifest, setEnvironment, HttpTransport, getNodeUrl,
  SessionOrgDataClient,
} from "@terminal3/t3n-sdk";
// @ts-ignore plain JS helper: undici fetch dies on this VM's proxy during
// handshake (socket closed); curl through the same proxy works.
import { curlFetch } from "./curl-fetch.mjs";

const email = process.env.T3N_EMAIL;
if (!email) {
  console.error("Missing T3N_EMAIL (the work email used at https://www.terminal3.io/claim-page).");
  process.exit(2);
}

function promptOtp(): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stderr });
  return new Promise((resolve) => {
    rl.question("Enter the OTP code emailed by Terminal 3: ", (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

const env = process.env.T3N_ENV === "production" ? "production" : "sandbox";
setEnvironment(env);
const client = new T3nClient({
  trustAnchor: await fetchTrustedManifest(env),
  wasmComponent: await loadWasmComponent(),
  transport: new HttpTransport(getNodeUrl(), 330000, curlFetch),
});
await client.handshake();
const did = await client.authenticate(
  createEmailOtpAuthInput({ email, getOtpCode: promptOtp }),
);
console.log("Connected as:", did);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
// Retry wrapper: on failure, `recover` re-checks existence first so a
// create that landed server-side but lost its response is reused, never
// duplicated. Returns recover()'s value when it finds the resource.
async function withRetry<T>(
  label: string,
  fn: () => Promise<T>,
  recover?: () => Promise<T | undefined>,
): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      console.error(`${label} attempt ${attempt}/3 failed:`, String(err).slice(0, 200));
      if (recover) {
        const found = await recover().catch(() => undefined);
        if (found !== undefined) {
          console.log(`${label}: resource already exists server-side, reusing.`);
          return found;
        }
      }
      if (attempt < 3) await sleep(attempt * 10000);
    }
  }
  throw lastErr;
}

if (process.argv[2] === "setup") {
  let orgDid = process.env.ORG_DID;
  if (!orgDid) {
    const mine = (await withRetry("myOrgs", () => client.myOrgs())).map((d) => d.value);
    orgDid = mine[0];
    if (orgDid) console.log("Reusing existing organisation:", orgDid);
  }
  if (!orgDid) {
    orgDid = await withRetry(
      "createOrganisation",
      async () => (await client.createOrganisation("Issue Triage Agent")).value,
      async () => (await client.myOrgs()).map((d) => d.value)[0],
    );
    console.log("Created organisation:", orgDid);
  }
  let agentDid = process.env.AGENT_DID ?? process.env.T3_AGENT_DID;
  if (!agentDid) {
    const existing = await withRetry("listAgents", () =>
      new SessionOrgDataClient(client, getNodeUrl()).listAgents({ orgDid, limit: 50 }),
    ).catch(() => undefined);
    const found = existing?.agents.find((a) => a.name === "issue-triage-agent");
    if (found) {
      agentDid = found.did;
      console.log("Reusing existing agent:", agentDid, "(apiKey not re-issued; check .env)");
    }
  }
  if (!agentDid) {
    const agent = await withRetry(
      "createAgent",
      () => client.createAgent(orgDid, "issue-triage-agent"),
      async () => {
        const list = await new SessionOrgDataClient(client, getNodeUrl()).listAgents({ orgDid, limit: 50 });
        const hit = list.agents.find((a) => a.name === "issue-triage-agent");
        return hit
          ? { agentDid: { value: hit.did }, apiKey: "" }
          : undefined;
      },
    );
    agentDid = agent.agentDid.value;
    if (!existsSync(".env")) appendFileSync(".env", "", { mode: 0o600 });
    appendFileSync(".env", `ORG_DID=${orgDid}\nAGENT_DID=${agentDid}\nAGENT_API_KEY=${agent.apiKey}\n`);
    chmodSync(".env", 0o600);
    console.log("Created agent:", agentDid, "(apiKey saved to .env, not printed)");
  } else {
    console.log("Agent already exists:", agentDid);
  }
  if (process.argv.includes("--fund-agent")) {
    await client.fundAgent(agentDid, toBaseUnits(5));
    console.log("Funded agent with 5 credits");
  }
  console.log(`export ORG_DID="${orgDid}" AGENT_DID="${agentDid}"`);
}
