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
  fetchTrustedManifest, setEnvironment,
} from "@terminal3/t3n-sdk";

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
});
await client.handshake();
const did = await client.authenticate(
  createEmailOtpAuthInput({ email, getOtpCode: promptOtp }),
);
console.log("Connected as:", did);

if (process.argv[2] === "setup") {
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
    await client.fundAgent(agentDid, toBaseUnits(5));
    console.log("Funded agent with 5 credits");
  }
  console.log(`export ORG_DID="${orgDid}" AGENT_DID="${agentDid}"`);
}
