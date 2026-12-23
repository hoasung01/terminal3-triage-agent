// Issue triage workflow, ported from issue-triage-minion (Cortensor build).
// Deterministic local classifier so the demo runs with zero model keys;
// an LLM provider can be plugged in behind the same verdict schema.

export type Category = "bug" | "feature" | "question" | "docs" | "other";
export type Priority = "P0" | "P1" | "P2" | "P3";

export interface TriageVerdict {
  category: Category;
  priority: Priority;
  labels: string[];
  suggested_assignee: string;
  next_action: string;
  summary: string;
}

const RULES: { category: Category; words: string[]; labels: string[] }[] = [
  { category: "bug", words: ["error", "crash", "fails", "broken", "429", "timeout", "exception", "bug", "not working"], labels: ["bug"] },
  { category: "feature", words: ["feature", "add support", "request", "would be nice", "enhancement"], labels: ["enhancement"] },
  { category: "docs", words: ["docs", "documentation", "readme", "typo", "example missing"], labels: ["documentation"] },
  { category: "question", words: ["how do i", "how to", "question", "?", "help"], labels: ["question"] },
];

export function triageIssue(title: string, body = ""): TriageVerdict {
  const text = `${title}\n${body}`.toLowerCase();
  const rule = RULES.find((r) => r.words.some((w) => text.includes(w)))
    ?? { category: "other" as Category, words: [], labels: ["triage"] };
  const urgent = /(production|down|outage|data loss|security|429|rate.?limit|quota)/.test(text);
  const priority: Priority = rule.category === "bug" ? (urgent ? "P1" : "P2")
    : rule.category === "feature" ? "P3" : "P2";
  const next_action = rule.category === "bug"
    ? (text.includes("429") || text.includes("rate")
        ? "Honor Retry-After, add exponential backoff with jitter, persist scan progress to resume."
        : "Reproduce with a minimal case, then bisect the failing path.")
    : rule.category === "feature" ? "Confirm scope with maintainers, then estimate."
    : rule.category === "docs" ? "Patch the doc page and link it from the README."
    : "Answer or route to the right maintainer.";
  return {
    category: rule.category,
    priority,
    labels: [...rule.labels, `priority:${priority.toLowerCase()}`],
    suggested_assignee: "maintainers",
    next_action,
    summary: title.slice(0, 140),
  };
}

export function validateVerdict(v: unknown): v is TriageVerdict {
  if (!v || typeof v !== "object") return false;
  const o = v as Record<string, unknown>;
  return ["bug", "feature", "question", "docs", "other"].includes(String(o.category))
    && ["P0", "P1", "P2", "P3"].includes(String(o.priority))
    && Array.isArray(o.labels)
    && typeof o.next_action === "string" && o.next_action.length > 0;
}
