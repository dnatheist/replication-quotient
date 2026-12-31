import { NextResponse } from "next/server";
import rubricJson from "@/generated/rubric.json";
import normsJson from "@/generated/norms.json";
import { demoScore, DEMO_TEXT, DEMO_TITLE } from "@/lib/rq/demo";
import { clipText, ExtractError, looksLikeTaxonomy, textFromUpload } from "@/lib/rq/extract";
import { followMethodLinks } from "@/lib/rq/links";
import { MAX_PASTE_CHARS, MAX_UPLOAD_BYTES } from "@/lib/rq/limits";
import { buildPrompt, modelConfigured, readPaperWithModel } from "@/lib/rq/model";
import { allowModelCall, allowScoreRequest, clientKey } from "@/lib/rq/rate-limit";
import { scorePaper } from "@/lib/rq/score";
import type { Norms, Rubric } from "@/lib/rq/types";

export const runtime = "nodejs";

const rubric = rubricJson as Rubric;
const norms = normsJson as Norms;

export async function GET() {
  return NextResponse.json({
    demo: !modelConfigured(),
    rubric_version: rubric.rubric_version,
    example: {
      title: DEMO_TITLE,
      text: DEMO_TEXT,
      score: demoScore(),
    },
  });
}

export async function POST(request: Request) {
  const limit = allowScoreRequest(clientKey());
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many score requests from this network. Please wait and try again." },
      { status: 429, headers: { "retry-after": String(limit.retryAfterSec) } },
    );
  }

  const lengthHeader = request.headers.get("content-length");
  const maxBody = MAX_UPLOAD_BYTES + 200_000;
  if (lengthHeader) {
    const length = Number(lengthHeader);
    if (!Number.isFinite(length) || length > maxBody) {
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

    let text = "";
    if (file instanceof File && file.size > 0) {
      text = await textFromUpload(file);
    } else if (pasted) {
      if (pasted.length > MAX_PASTE_CHARS) {
        return NextResponse.json({ error: "Pasted text is longer than the scoring limit." }, { status: 413 });
      }
      text = clipText(pasted);
    } else {
      return NextResponse.json({ error: "Upload a PDF, DOCX or TXT file, or paste the methods and results." }, { status: 400 });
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

    if (!allowModelCall()) {
      return NextResponse.json(
        { error: "The site has reached its hourly scoring limit. Please try again later." },
        { status: 429 },
      );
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
