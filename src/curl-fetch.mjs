import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export async function curlFetch(url, init = {}) {
  const headFile = join(mkdtempSync(join(tmpdir(), "t3curl-")), "headers");
  // 300s: myOrgs() timed out at 120s with 0 bytes on 2026-12-23 (egress
  // approval may lapse mid-run); long ceiling + connect timeout so a dead
  // connection fails fast but a slow TEE response still lands.
  const args = ["-sS", "-m", "300", "--connect-timeout", "30", "-D", headFile, "-X", init.method || "GET"];
  const headers = new Headers(init.headers || {});
  headers.forEach((v, k) => { args.push("-H", `${k}: ${v}`); });
  if (init.body != null) {
    if (typeof init.body === "string") args.push("--data-binary", init.body);
    else if (init.body instanceof Uint8Array) args.push("--data-binary", "@-");
    else args.push("--data-binary", String(init.body));
  }
  args.push(String(url));
  const child = spawn("curl", args);
  if (init.body instanceof Uint8Array) child.stdin.end(Buffer.from(init.body));
  else child.stdin.end();
  const chunks = []; const errs = [];
  child.stdout.on("data", (d) => chunks.push(d));
  child.stderr.on("data", (d) => errs.push(d));
  const code = await new Promise((res) => child.on("close", res));
  if (code !== 0) throw new Error(`curl exit ${code}: ${Buffer.concat(errs).toString().slice(0, 300)}`);
  const body = Buffer.concat(chunks);
  let rest = readFileSync(headFile); let status = 0; let respHeaders = new Headers();
  while (true) {
    const idx = rest.indexOf("\r\n\r\n");
    if (idx === -1) break;
    const head = rest.subarray(0, idx).toString();
    rest = rest.subarray(idx + 4);
    const lines = head.split("\r\n");
    status = parseInt(lines[0].split(" ")[1], 10);
    respHeaders = new Headers();
    for (const line of lines.slice(1)) {
      const c = line.indexOf(":");
      if (c > 0) respHeaders.append(line.slice(0, c).trim(), line.slice(c + 1).trim());
    }
    if (status >= 100 && status < 200) continue;
    if (rest.subarray(0, 5).toString() === "HTTP/") continue; // proxy CONNECT block
    break;
  }
  return new Response(body, { status, headers: respHeaders });
}
