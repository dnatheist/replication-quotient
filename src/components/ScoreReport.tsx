import type { ScoreResult } from "@/lib/rq/types";

export interface ReportCopy {
  out_of_scope: string;
  demo_mode: string;
  demo_fallback: string;
  core_label: string;
  benchmark_note: string;
  openness_separate: string;
  low_n_title: string;
  exempt: string;
  low_n_help: string;
  criteria_title: string;
  check_headers: string[];
  level_full: string;
  level_two_thirds: string;
  level_third: string;
  level_zero: string;
  openness_title: string;
  openness_never: string;
  suggestions_title: string;
  no_suggestions: string;
  links_title: string;
  notes_title: string;
}

export function ScoreReport({
  score,
  demo,
  message,
  sources,
  copy,
}: {
  score: ScoreResult;
  demo?: boolean;
  message?: string;
  sources?: { url: string; kind: string; status: string; note?: string }[];
  copy: ReportCopy;
}) {
  const levelName: Record<string, string> = {
    full: copy.level_full,
    two_thirds: copy.level_two_thirds,
    third: copy.level_third,
    zero: copy.level_zero,
  };

  if (score.out_of_scope) {
    return (
      <section className="panel" aria-live="polite">
        <h2>{copy.out_of_scope}</h2>
        <p>{score.out_of_scope_reason}</p>
      </section>
    );
  }

  return (
    <section aria-live="polite">
      {demo ? (
        <p className="banner warn">
          <strong>{copy.demo_mode}</strong> {message || copy.demo_fallback}
        </p>
      ) : null}
      <div className="panel score-hero">
        <div className="rq-badge" aria-label={`RQ ${score.rq.toFixed(1)}`}>
          <div>
            <span>RQ</span>
            <strong>{score.rq.toFixed(1)}</strong>
          </div>
        </div>
        <div>
          <h2>
            {copy.core_label} {score.core} / 100
          </h2>
          <p>{score.position.summary}</p>
          <p className="help">{copy.benchmark_note}</p>
          <p>
            Rubric {score.rubric_version}. {copy.openness_separate}: {score.openness.score} / {score.openness.max}.{" "}
            {score.openness.note}
          </p>
        </div>
      </div>

      <h2>{copy.low_n_title}</h2>
      <div className="panel">
        <p>
          <span className={`pill ${score.low_n.answer}`}>{score.low_n.exempt ? copy.exempt : score.low_n.answer}</span>{" "}
          {score.low_n.summary}
        </p>
        <p className="help">{copy.low_n_help}</p>
      </div>

      <h2>{copy.criteria_title}</h2>
      {score.criteria.map((criterion) => (
        <article className="panel" key={criterion.id} style={{ marginBottom: "0.8rem" }}>
          <h3>
            {criterion.id} {criterion.name}: {criterion.points} / {criterion.max}
          </h3>
          <p className="help">
            {levelName[criterion.level]} · check share {criterion.share.toFixed(2)}
          </p>
          <table>
            <thead>
              <tr>
                {copy.check_headers.map((header) => (
                  <th key={header}>{header}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {criterion.checks.map((check) => (
                <tr key={check.id}>
                  <td>
                    <strong>{check.id}</strong> {check.prompt}
                    {check.note ? <div className="help">{check.note}</div> : null}
                  </td>
                  <td>
                    <span className={`pill ${check.answer}`}>{check.answer}</span>
                  </td>
                  <td>{check.evidence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </article>
      ))}

      <h2>{copy.openness_title}</h2>
      <div className="panel">
        <p>
          Data {score.openness.data} · Code {score.openness.code} · Open access {score.openness.open_access} · Total{" "}
          {score.openness.score} / {score.openness.max}
        </p>
        <p className="help">{copy.openness_never}</p>
      </div>

      <h2>{copy.suggestions_title}</h2>
      {score.suggestions.length === 0 ? (
        <p>{copy.no_suggestions}</p>
      ) : (
        <ol className="tips">
          {score.suggestions.map((suggestion) => (
            <li key={suggestion.check}>
              <strong>
                {suggestion.check} ({suggestion.answer})
              </strong>
              : {suggestion.tip}
            </li>
          ))}
        </ol>
      )}

      {sources && sources.length > 0 ? (
        <>
          <h2>{copy.links_title}</h2>
          <ul>
            {sources.map((source) => (
              <li key={source.url}>
                {source.kind}: {source.url} — {source.status}
                {source.note ? `. ${source.note}` : ""}
              </li>
            ))}
          </ul>
        </>
      ) : null}

      {score.notes.length > 0 ? (
        <>
          <h2>{copy.notes_title}</h2>
          <ul>
            {score.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}
