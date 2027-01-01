import { NextResponse } from "next/server";
import { isScoreJobId, readScoreJob } from "@/lib/score-jobs";

export const runtime = "nodejs";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!isScoreJobId(id)) {
    return NextResponse.json({ error: "That score request was not found." }, { status: 404 });
  }
  const job = await readScoreJob(id);
  if (!job) {
    return NextResponse.json({ error: "That score request was not found." }, { status: 404 });
  }
  if (job.status === "failed") {
    return NextResponse.json({
      status: "failed",
      error: job.error || "The paper could not be scored. The uploaded text was not stored. Please try again.",
    });
  }
  if (job.status === "done") {
    if (!job.report) {
      return NextResponse.json({ error: "That score report has already been collected." }, { status: 404 });
    }
    return NextResponse.json({ status: "done", ...job.report });
  }
  return NextResponse.json({ status: job.status });
}
