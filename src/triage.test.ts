import { triageIssue, validateVerdict } from "./triage.ts";

const v = triageIssue("CoinGecko API 429 during pool scan", "After ~30 requests we get HTTP 429 and retry immediately, burning quota.");
console.assert(validateVerdict(v), "verdict must validate");
console.assert(v.category === "bug" && v.priority === "P1", `expected bug/P1, got ${v.category}/${v.priority}`);

// Body missing still triages; other categories land correctly.
const cases: [string, string][] = [
  ["Feature request: add support for webhooks", "feature"],
  ["How do I configure the agent?", "question"],
  ["Docs typo in README example", "docs"],
  ["Something odd happened", "other"],
];
for (const [title, expected] of cases) {
  const r = triageIssue(title);
  console.assert(validateVerdict(r), `verdict must validate for: ${title}`);
  console.assert(r.category === expected, `expected ${expected} for "${title}", got ${r.category}`);
}
console.log("triage.test OK", JSON.stringify(v));
