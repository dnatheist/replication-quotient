import rubricJson from "@/generated/rubric.json";
import type { Answer, CheckAnswer, Rubric } from "./types";
import type { FollowedLink } from "./links";

const rubric = rubricJson as Rubric;

export interface ModelReading {
  taxonomy: boolean;
  descriptive_or_inferential: "descriptive" | "inferential";
  study_type: string;
  checks: Record<string, CheckAnswer>;
  openness: { data: number; code: number; open_access: number; evidence: string };
  modules?: Record<string, Record<string, CheckAnswer>>;
  confidence: { rating: "high" | "medium" | "low"; reason: string };
  notes: string;
}

export function liveScoringEnabled(): boolean {
  const flag = process.env.RQ_LIVE_SCORING;
  return flag === "1" || flag === "true";
}

export function modelConfigured(): boolean {
  return liveScoringEnabled() && Boolean(apiKey());
}

function apiKey(): string | undefined {
  return process.env.RQ_MODEL_API_KEY || process.env.OPENAI_API_KEY || process.env.GROQ_API_KEY || process.env.OPENROUTER_API_KEY;
}

function provider(): string {
  return process.env.RQ_MODEL_PROVIDER || "gemini";
}

function modelName(): string {
  if (process.env.RQ_MODEL_NAME) return process.env.RQ_MODEL_NAME;
  if (provider() === "groq") return "llama-3.1-8b-instant";
  if (provider() === "anthropic") return "claude-3-5-haiku-latest";
  if (provider() === "openai" || provider() === "openrouter") return "gpt-4o-mini";
  return "gemini-3.8-flash";
}

function baseUrl(): string {
  if (process.env.RQ_MODEL_BASE_URL) return process.env.RQ_MODEL_BASE_URL.replace(/\/$/, "");
  if (provider() === "groq") return "https://api.groq.com/openai/v1";
  if (provider() === "openrouter") return "https://openrouter.ai/api/v1";
  if (provider() === "anthropic") return "https://api.anthropic.com";
  if (provider() === "openai") return "https://api.openai.com/v1";
  return "https://generativelanguage.googleapis.com/v1beta/openai";
}

export function liveModelSettings(): { provider: string; model: string; baseUrl: string } {
  return { provider: provider(), model: modelName(), baseUrl: baseUrl() };
}

export function buildPrompt(text: string, links: FollowedLink[], field?: string, doi?: string): string {
  const checks = rubric.criteria
    .map((criterion) => {
      const lines = criterion.checks
        .map((check) => {
          const na = check.na_allowed ? ` na allowed: ${check.na_when}` : " na not allowed.";
          return `- ${check.id}: ${check.prompt}${check.rules ? " " + check.rules : ""}${na}`;
        })
        .join("\n");
      return `${criterion.id} ${criterion.name} (max ${criterion.max})\n${lines}`;
    })
    .join("\n\n");

  const linkNotes = links
    .map((link) => {
      const body = link.status === "opened" && link.text ? `\nTEXT:\n${link.text.slice(0, 6000)}` : "";
      return `- ${link.kind}: ${link.url} [${link.status}] ${link.note ?? ""}${body}`;
    })
    .join("\n");

  return `You score one paper for the Replication Quotient. Rubric version ${rubric.rubric_version}.
Question: ${rubric.question}

Rules:
${rubric.rules
    .filter((rule) => rule.id !== "disagreement-note")
    .map((rule) => `- ${rule.text}`)
    .join("\n")}

Answer every core check as yes, partial, no, or na only where na is allowed.
yes = 1, partial = 0.5, no = 0. A detail check is partial if it is stated for some but not all relevant items, or is too vague to follow.
Every yes or partial needs a short verbatim quote from the paper or an opened source. If you cannot quote it, answer no and say where you looked.
Do not compute the core score, criterion levels, or RQ. The site computes those.
Openness is separate and never changes RQ. Choose one data points value from 0, 3, 4, 5, 6; one code value from 0, 2, 4; one open-access value from 0 or 3. A repository link counts until shown broken, empty or restricted.
If the paper is descriptive taxonomy, set taxonomy true.
Descriptive means the Results report no test outcomes. Inferential means any p-value, significant, ns, significance letters, or a confidence interval used to claim a difference.
Field hint: ${field || "not given"}. DOI hint: ${doi || "not given"}.

Checks:
${checks}

Sources considered:
${linkNotes || "No links were found in the text."}

Return only JSON with this shape:
{
  "taxonomy": false,
  "descriptive_or_inferential": "inferential",
  "study_type": "field survey",
  "checks": { "C1a": { "answer": "yes", "evidence": "quote", "evidence_type": "quote" } },
  "openness": { "data": 0, "code": 0, "open_access": 0, "evidence": "quote" },
  "confidence": { "rating": "medium", "reason": "one line" },
  "notes": ""
}
Include every check id from C1a through C6c.

Paper text:
${text}`;
}

export async function readPaperWithModel(prompt: string): Promise<ModelReading> {
  const key = apiKey();
  if (!key) throw new Error("No model API key is configured.");
  const raw = provider() === "anthropic" ? await callAnthropic(key, prompt) : await callOpenAiCompatible(key, prompt);
  return parseReading(raw);
}

async function callOpenAiCompatible(key: string, prompt: string): Promise<string> {
  const response = await fetch(`${baseUrl()}/chat/completions`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${key}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: modelName(),
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "Return only valid JSON. Do not include paper text beyond short evidence quotes." },
        { role: "user", content: prompt },
      ],
    }),
  });
  if (!response.ok) {
    throw new Error(`The scoring model returned HTTP ${response.status}.`);
  }
  const body = (await response.json()) as { choices?: { message?: { content?: string } }[] };
  const content = body.choices?.[0]?.message?.content;
  if (!content) throw new Error("The scoring model returned an empty answer.");
  return content;
}

async function callAnthropic(key: string, prompt: string): Promise<string> {
  const response = await fetch(`${baseUrl()}/v1/messages`, {
    method: "POST",
    headers: {
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: modelName(),
      max_tokens: 4000,
      temperature: 0,
      messages: [{ role: "user", content: prompt }],
    }),
  });
  if (!response.ok) throw new Error(`The scoring model returned HTTP ${response.status}.`);
  const body = (await response.json()) as { content?: { text?: string }[] };
  const content = body.content?.map((part) => part.text ?? "").join("\n");
  if (!content) throw new Error("The scoring model returned an empty answer.");
  return content;
}

function parseReading(raw: string): ModelReading {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("The scoring model did not return JSON.");
  const parsed = JSON.parse(raw.slice(start, end + 1)) as Partial<ModelReading>;
  const checks: Record<string, CheckAnswer> = {};
  for (const criterion of rubric.criteria) {
    for (const check of criterion.checks) {
      const given = parsed.checks?.[check.id];
      const answer = normaliseAnswer(given?.answer);
      checks[check.id] = {
        answer,
        evidence: typeof given?.evidence === "string" ? given.evidence.slice(0, 500) : "",
        evidence_type: given?.evidence_type === "url" || given?.evidence_type === "none" ? given.evidence_type : "quote",
      };
    }
  }
  const descriptive = parsed.descriptive_or_inferential === "descriptive" ? "descriptive" : "inferential";
  return {
    taxonomy: Boolean(parsed.taxonomy),
    descriptive_or_inferential: descriptive,
    study_type: typeof parsed.study_type === "string" ? parsed.study_type : "other",
    checks,
    openness: {
      data: Number(parsed.openness?.data ?? 0),
      code: Number(parsed.openness?.code ?? 0),
      open_access: Number(parsed.openness?.open_access ?? 0),
      evidence: typeof parsed.openness?.evidence === "string" ? parsed.openness.evidence.slice(0, 500) : "",
    },
    confidence: {
      rating: parsed.confidence?.rating === "high" || parsed.confidence?.rating === "low" ? parsed.confidence.rating : "medium",
      reason: parsed.confidence?.reason?.slice(0, 300) || "Automated reading of the uploaded text.",
    },
    notes: typeof parsed.notes === "string" ? parsed.notes.slice(0, 1000) : "",
  };
}

function normaliseAnswer(value: unknown): Answer {
  if (value === "yes" || value === "partial" || value === "no" || value === "na") return value;
  return "no";
}
