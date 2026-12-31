import { NextResponse } from "next/server";
import rubricJson from "@/generated/rubric.json";
import normsJson from "@/generated/norms.json";
import { demoScore, DEMO_TEXT, DEMO_TITLE } from "@/lib/rq/demo";
import { clipText, ExtractError, looksLikeTaxonomy, textFromUpload } from "@/lib/rq/extract";
import { botProblem, clientIp, plausibilityProblem, turnstileOk, turnstileSiteKey } from "@/lib/rq/guard";
import { followMethodLinks } from "@/lib/rq/links";
import { MAX_PASTE_CHARS, MAX_UPLOAD_BYTES } from "@/lib/rq/limits";
import { buildPrompt, modelConfigured, readPaperWithModel } from "@/lib/rq/model";
import { scorePaper } from "@/lib/rq/score";
import { checkLiveScoreLimits, countRejection, recordLiveScore } from "@/lib/score-store";
import type { Norms, Rubric } from "@/lib/rq/types";

export const runtime = "nodejs";

const rubric = rubricJson as Rubric;
const norms = normsJson as Norms;

export async function GET() {
  return NextResponse.json({
    demo: !modelConfigured(),
    rubric_version: rubric.rubric_version,
    turnstile_site_key: turnstileSiteKey(),
    form_started_at: new Date().toISOString(),
    example: {
      title: DEMO_TITLE,
      text: DEMO_TEXT,
      score: demoScore(),
    },
  });
}

export async function POST(request: Request) {
  const lengthHeader = request.headers.get("content-length");
  const maxBody = MAX_UPLOAD_BYTES + 200_000;
  if (lengthHeader) {
    const length = Number(lengthHeader);
    if (!Number.isFinite(length) || length > maxBody) {
      await countRejection("too_large").catch(() => undefined);
      return NextResponse.json({ error: "The upload is larger than 8 MB." }, { status: 413 });
    }
  }

  try {
    const body = await readBodyLimited(request, maxBody);
    const form = await new Response(Buffer.from(body), { headers: request.headers }).formData();
    const field = stringField(form.get("field"));
    const doi = stringField(form.get("doi"));
    const pasted = stringField(form.get("text"));
    const file = form.get("file");
    const ip = clientIp(request);

    const bot = botProblem({
      honeypot: stringField(form.get("company_website")),
      startedAt: stringField(form.get("form_started_at")),
      turnstileToken: stringField(form.get("cf-turnstile-response")),
      turnstileRequired: Boolean(turnstileSiteKey() && process.env.TURNSTILE_SECRET_KEY?.trim()),
    });
    if (bot) {
      await countRejection(bot);
      return NextResponse.json({ error: "The score request could not be accepted. Please reload the page and try again." }, { status: 400 });
    }
    if (turnstileSiteKey() && process.env.TURNSTILE_SECRET_KEY?.trim()) {
      const passed = await turnstileOk(stringField(form.get("cf-turnstile-response")), ip);
      if (!passed) {
        await countRejection("bot_check");
        return NextResponse.json({ error: "The bot check did not pass. Please try again." }, { status: 400 });
      }
    }

    let text = "";
    if (file instanceof File && file.size > 0) {
      text = await textFromUpload(file);
    } else if (pasted) {
      if (pasted.length > MAX_PASTE_CHARS) {
        await countRejection("too_long");
        return NextResponse.json({ error: "Pasted text is longer than the scoring limit." }, { status: 413 });
      }
      text = clipText(pasted);
    } else {
      return NextResponse.json({ error: "Upload a PDF, DOCX or TXT file, or paste the methods and results." }, { status: 400 });
    }

    const implausible = plausibilityProblem(text);
    if (implausible) {
      await countRejection(implausible);
      const message =
        implausible === "too_short"
          ? "That text is too short to be a methods and results section."
          : implausible === "too_long"
            ? "Pasted text is longer than the scoring limit."
            : "That text does not look like a methods and results section.";
      return NextResponse.json({ error: message }, { status: 400 });
    }

    if (!modelConfigured()) {
      return NextResponse.json({
        demo: true,
        stored: false,
        message:
          "Live scoring is off, so the uploaded text was discarded without being scored or stored. The worked example below shows how a score is reported.",
        title: DEMO_TITLE,
        field: field || null,
        doi: doi || null,
        score: demoScore(),
      });
    }

    const limits = await checkLiveScoreLimits(ip);
    if (!limits.ok) {
      await countRejection(limits.reason);
      return NextResponse.json({ error: limits.message }, { status: 429 });
    }

    const links = await followMethodLinks(text);
    const reading = await readPaperWithModel(buildPrompt(text, links, field, doi));
    const taxonomy = reading.taxonomy || looksLikeTaxonomy(text);
    const score = scorePaper(
      {
        checks: reading.checks,
        descriptiveOrInferential: reading.descriptive_or_inferential,
        openness: reading.openness,
        field,
        taxonomy,
        notes: [
          reading.notes,
          `Study type read as ${reading.study_type}.`,
          `Confidence: ${reading.confidence.rating}. ${reading.confidence.reason}`,
          "This is one automated reading, not the three-rater median used in the benchmark. Use it to improve a draft.",
        ].filter(Boolean),
      },
      rubric,
      norms,
    );

    if (!score.out_of_scope) {
      await recordLiveScore(score.rq, rubric.rubric_version);
    }

    return NextResponse.json({
      demo: false,
      stored: false,
      field: field || null,
      doi: doi || null,
      study_type: reading.study_type,
      openness_evidence: reading.openness.evidence,
      sources: links.map(({ url, kind, status, note }) => ({ url, kind, status, note })),
      score,
    });
  } catch (error) {
    if (error instanceof ExtractError) {
      if (error.status === 413) await countRejection("too_large").catch(() => undefined);
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: "The paper could not be scored. The uploaded text was not stored. Please try again." },
      { status: 500 },
    );
  }
}

function stringField(value: FormDataEntryValue | null): string {
  return typeof value === "string" ? value.trim() : "";
}

async function readBodyLimited(request: Request, maxBytes: number): Promise<Uint8Array> {
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw new ExtractError("The upload is larger than 8 MB.", 413);
    }
    chunks.push(value);
  }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}
