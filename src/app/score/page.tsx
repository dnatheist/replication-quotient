import { ScoreForm, type ScoreCopy } from "@/components/ScoreForm";
import type { ReportCopy } from "@/components/ScoreReport";
import { loadContent } from "@/lib/content";

export const metadata = { title: "Score a paper" };

export default function ScorePage() {
  const copy = loadContent<ScoreCopy>("score");
  const report = loadContent<ReportCopy>("score-report");
  return <ScoreForm copy={copy} report={report} />;
}
