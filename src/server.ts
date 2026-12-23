// Traction-counting triage API. Every call is attributed to a caller DID
// (self-reported x-did header; anonymous bucket otherwise). The dashboard
// count is self-reported usage evidence; official traction is credit
// consumed on T3 Network. Privacy: the usage log stores only
// {at, did, category, priority} — never the issue title/body.
import { createServer } from "node:http";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { triageIssue, validateVerdict } from "./triage.ts";

const DATA = new URL("../data/usage.json", import.meta.url).pathname;
type Usage = { total: number; byDid: Record<string, number>; byCategory: Record<string, number>; log: unknown[] };
const usage: Usage = existsSync(DATA) ? JSON.parse(readFileSync(DATA, "utf8"))
  : { total: 0, byDid: {}, byCategory: {}, log: [] };
const save = () => writeFileSync(DATA, JSON.stringify(usage, null, 2));

createServer((req, res) => {
  const json = (code: number, body: unknown) => {
    res.writeHead(code, { "content-type": "application/json" });
    res.end(JSON.stringify(body, null, 2));
  };
  if (req.method === "POST" && req.url === "/triage") {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      try {
        const { title, body } = JSON.parse(raw || "{}");
        if (!title) return json(400, { error: "title required" });
        const verdict = triageIssue(String(title), String(body ?? ""));
        if (!validateVerdict(verdict)) return json(500, { error: "invalid verdict" });
        const did = String(req.headers["x-did"] ?? "anonymous");
        usage.total += 1;
        usage.byDid[did] = (usage.byDid[did] ?? 0) + 1;
        usage.byCategory[verdict.category] = (usage.byCategory[verdict.category] ?? 0) + 1;
        // Privacy: never persist the issue title/body or raw verdict.
        usage.log.push({ at: new Date().toISOString(), did, category: verdict.category, priority: verdict.priority });
        save();
        json(200, { verdict, traction: { total: usage.total, uniqueDids: Object.keys(usage.byDid).length, didSource: "self-reported x-did header", officialTraction: "credit consumed on T3 Network" } });
      } catch { json(400, { error: "bad json" }); }
    });
  } else if (req.url === "/stats.json") {
    json(200, { totalTriaged: usage.total, uniqueDids: Object.keys(usage.byDid).length, didSource: "self-reported x-did header (not verified)", officialTraction: "credit consumed on T3 Network", byDid: usage.byDid, byCategory: usage.byCategory });
  } else if (req.url === "/" || req.url === "/dashboard") {
    res.writeHead(200, { "content-type": "text/html" });
    res.end(readFileSync(new URL("../public/dashboard.html", import.meta.url), "utf8"));
  } else json(404, { error: "not found" });
}).listen(Number(process.env.PORT ?? 8787), () => console.log("triage API on http://localhost:8787 (POST /triage, GET /dashboard, GET /stats.json)"));
