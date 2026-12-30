import type { ScoreResult } from "@/lib/rq/types";

const levelName: Record<string, string> = {
  full: "Full marks",
  two_thirds: "About two thirds",
  third: "About a third",
  zero: "No marks",
};

export function ScoreReport({
  score,
  demo,
  message,
  sources,
}: {
  score: ScoreResult;
  demo?: boolean;
  message?: string;
  sources?: { url: string; kind: string; status: string; note?: string }[];
}) {
  if (score.out_of_scope) {
    return (
      <section className="panel" aria-live="polite">
        <h2>Out of scope</h2>
        <p>{score.out_of_scope_reason}</p>
      </section>
    );
  }

  return (
    <section aria-live="polite">
      {demo ? (
        <p className="banner warn">
          <strong>Demo mode.</strong>{" "}
          {message || "No scoring key is configured. This is a worked example, not a score of your upload."}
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
          <h2>Core {score.core} / 100</h2>
          <p>{score.position.summary}</p>
          <p className="help">
            The benchmark median is above 120, because later rounds scored higher than the original calibration set. An RQ near
            100 is close to that original mean, not the middle of the current benchmark.
          </p>
          <p>
            Rubric {score.rubric_version}. Openness is separate: {score.openness.score} / {score.openness.max}. {score.openness.note}
          </p>
        </div>
      </div>

      <h2>Low-n check</h2>
      <div className="panel">
        <p>
          <span className={`pill ${score.low_n.answer}`}>{score.low_n.exempt ? "Exempt" : score.low_n.answer}</span>{" "}
          {score.low_n.summary}
        </p>
        <p className="help">
          The check counts independent units, not repeated measurements. Descriptive studies that make no significance claims are
          not marked down for low n.
        </p>
      </div>

      <h2>Criteria</h2>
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
                <th>Check</th>
                <th>Answer</th>
                <th>Evidence</th>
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

      <h2>Openness, reported separately</h2>
      <div className="panel">
        <p>
          Data {score.openness.data} · Code {score.openness.code} · Open access {score.openness.open_access} · Total{" "}
          {score.openness.score} / {score.openness.max}
        </p>
        <p className="help">Openness never changes the RQ.</p>
      </div>

      <h2>Suggestions, most useful first</h2>
      {score.suggestions.length === 0 ? (
        <p>No missed or partial checks. Keep the same standard if you add analyses or supplements.</p>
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
          <h2>Links considered</h2>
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
          <h2>Notes</h2>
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
