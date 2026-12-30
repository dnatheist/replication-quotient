"use client";

import { FormEvent, useEffect, useState } from "react";
import { ScoreReport } from "@/components/ScoreReport";
import type { ScoreResult } from "@/lib/rq/types";

interface ScoreResponse {
  demo?: boolean;
  message?: string;
  error?: string;
  score?: ScoreResult;
  sources?: { url: string; kind: string; status: string; note?: string }[];
  example?: { title: string; text: string; score: ScoreResult };
}

export default function ScorePage() {
  const [demo, setDemo] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ScoreResponse | null>(null);
  const [exampleText, setExampleText] = useState("");

  useEffect(() => {
    fetch("/api/score")
      .then((response) => response.json())
      .then((body: ScoreResponse) => {
        setDemo(Boolean(body.demo));
        setExampleText(body.example?.text ?? "");
      })
      .catch(() => setError("The score service could not be reached."));
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setResult(null);
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      const response = await fetch("/api/score", { method: "POST", body: data });
      const body = (await response.json()) as ScoreResponse;
      if (!response.ok) {
        setError(body.error || "The paper could not be scored.");
      } else {
        setResult(body);
      }
    } catch {
      setError("The paper could not be scored. Nothing was stored.");
    } finally {
      setBusy(false);
    }
  }

  async function showExample() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/score");
      const body = (await response.json()) as ScoreResponse;
      if (body.example) {
        setResult({
          demo: true,
          message: "Worked example from the scoring engine. It is not a score of an uploaded paper.",
          score: body.example.score,
        });
      }
    } catch {
      setError("The worked example could not be loaded.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1>Score a paper</h1>
      <p className="lede">
        Upload a PDF, DOCX or TXT, or paste the Materials and Methods and the Results. You can add a field and a DOI. The site
        returns an RQ, the criterion breakdown, the position against the benchmark, and suggestions.
      </p>
      <p className="note">
        <strong>Uploaded drafts and results are never stored.</strong> The file or pasted text is processed in memory for this
        request only. There is no database of submissions, and paper content is not logged.
      </p>
      {demo ? (
        <p className="banner warn">
          <strong>Demo mode.</strong> No model API key is configured yet. You can still run the form: the upload is discarded
          without being scored, and the site shows a worked example so you can see the report. Live scoring starts when a key is
          added.
        </p>
      ) : null}

      <form className="panel" onSubmit={onSubmit}>
        <label htmlFor="file">Paper file</label>
        <input id="file" name="file" type="file" accept=".pdf,.docx,.txt,application/pdf,text/plain" />
        <p className="help">PDF, DOCX or TXT, up to 8 MB.</p>

        <label htmlFor="text">Or paste methods and results</label>
        <textarea id="text" name="text" placeholder="Paste the Materials and Methods and the Results." />

        <label htmlFor="field">Field or discipline (optional)</label>
        <select id="field" name="field" defaultValue="">
          <option value="">Not specified — compare with all fields</option>
          <option value="freshwater biology">Freshwater biology</option>
          <option value="ecosystem science">Ecosystem science</option>
          <option value="environmental science">Environmental science</option>
          <option value="other">Other field</option>
        </select>
        <p className="help">Norms are set across fields. A field choice adds that field&apos;s benchmark position when one exists.</p>

        <label htmlFor="doi">DOI (optional)</label>
        <input id="doi" name="doi" type="text" placeholder="10.7717/peerj.1234" />

        <div className="actions">
          <button className="button" type="submit" disabled={busy}>
            {busy ? "Scoring…" : "Get RQ score"}
          </button>
          <button className="button secondary" type="button" onClick={showExample} disabled={busy}>
            Show worked example
          </button>
        </div>
      </form>

      {exampleText ? (
        <details className="panel" style={{ marginTop: "1rem" }}>
          <summary>Worked example text</summary>
          <pre style={{ whiteSpace: "pre-wrap" }}>{exampleText}</pre>
        </details>
      ) : null}

      {error ? (
        <p className="banner warn" role="alert">
          {error}
        </p>
      ) : null}

      {result?.score ? (
        <ScoreReport score={result.score} demo={result.demo} message={result.message} sources={result.sources} />
      ) : null}
    </>
  );
}
