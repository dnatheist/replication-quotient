"use client";

import { FormEvent, useEffect, useState } from "react";
import { ScoreReport, type ReportCopy } from "@/components/ScoreReport";
import type { ScoreResult } from "@/lib/rq/types";

interface ScoreResponse {
  demo?: boolean;
  message?: string;
  error?: string;
  job_id?: string;
  status?: string;
  score?: ScoreResult;
  sources?: { url: string; kind: string; status: string; note?: string }[];
  example?: { title: string; text: string; score: ScoreResult };
  turnstile_site_key?: string;
  form_started_at?: string;
}

export interface ScoreCopy {
  title: string;
  lede: string;
  privacy: string;
  demo_banner: string;
  file_label: string;
  file_help: string;
  text_label: string;
  text_placeholder: string;
  field_label: string;
  field_help: string;
  field_any: string;
  fields: { value: string; label: string }[];
  doi_label: string;
  doi_placeholder: string;
  submit: string;
  submit_busy: string;
  score_progress: string;
  score_timeout: string;
  example_button: string;
  example_summary: string;
  service_error: string;
  score_error: string;
  score_error_unstored: string;
  example_message: string;
}

export function ScoreForm({ copy, report }: { copy: ScoreCopy; report: ReportCopy }) {
  const [demo, setDemo] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ScoreResponse | null>(null);
  const [exampleText, setExampleText] = useState("");
  const [startedAt, setStartedAt] = useState("");
  const [turnstileKey, setTurnstileKey] = useState("");
  const [progress, setProgress] = useState("");
  const [paperTitle, setPaperTitle] = useState("");

  useEffect(() => {
    if (!result?.score) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [result]);

  useEffect(() => {
    fetch("/api/score")
      .then((response) => response.json())
      .then((body: ScoreResponse) => {
        setDemo(Boolean(body.demo));
        setExampleText(body.example?.text ?? "");
        setStartedAt(body.form_started_at ?? new Date().toISOString());
        setTurnstileKey(body.turnstile_site_key ?? "");
      })
      .catch(() => setError(copy.service_error));
  }, [copy.service_error]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setResult(null);
    setProgress("");
    const form = event.currentTarget;
    const data = new FormData(form);
    const file = data.get("file");
    setPaperTitle(file instanceof File && file.name ? file.name.replace(/\.[^.]+$/, "") : "");
    try {
      const response = await fetch("/api/score", { method: "POST", body: data });
      const body = (await response.json()) as ScoreResponse;
      if (!response.ok && response.status !== 202) {
        setError(body.error || copy.score_error);
      } else if (body.job_id) {
        setProgress(copy.score_progress);
        const finished = await pollScoreJob(body.job_id, copy.score_timeout, copy.score_error_unstored);
        if (finished.error || !finished.score) setError(finished.error || copy.score_error);
        else setResult(finished);
      } else {
        setResult(body);
      }
    } catch {
      setError(copy.score_error_unstored);
    } finally {
      setBusy(false);
      setProgress("");
    }
  }

  async function showExample() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/score");
      const body = (await response.json()) as ScoreResponse;
      if (body.example) {
        setPaperTitle(body.example.title);
        setResult({
          demo: true,
          message: copy.example_message,
          score: body.example.score,
        });
      }
    } catch {
      setError(copy.service_error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1>{copy.title}</h1>
      <p className="lede">{copy.lede}</p>
      <p className="note">
        <strong>{copy.privacy}</strong>
      </p>
      {demo ? <p className="banner warn">{copy.demo_banner}</p> : null}

      <form className="panel score-form" onSubmit={onSubmit}>
        <label htmlFor="file">{copy.file_label}</label>
        <input id="file" name="file" type="file" accept=".pdf,.docx,.txt,application/pdf,text/plain" />
        <p className="help">{copy.file_help}</p>

        <label htmlFor="text">{copy.text_label}</label>
        <textarea id="text" name="text" placeholder={copy.text_placeholder} />

        <label htmlFor="field">{copy.field_label}</label>
        <select id="field" name="field" defaultValue="">
          <option value="">{copy.field_any}</option>
          {copy.fields.map((field) => (
            <option key={field.value} value={field.value}>
              {field.label}
            </option>
          ))}
        </select>
        <p className="help">{copy.field_help}</p>

        <label htmlFor="doi">{copy.doi_label}</label>
        <input id="doi" name="doi" type="text" placeholder={copy.doi_placeholder} />

        <div className="hp" aria-hidden="true">
          <label htmlFor="company_website">Company website</label>
          <input id="company_website" name="company_website" type="text" tabIndex={-1} autoComplete="off" />
        </div>
        <input type="hidden" name="form_started_at" value={startedAt} />
        {turnstileKey ? <Turnstile siteKey={turnstileKey} /> : null}

        <div className="actions">
          <button className="button" type="submit" disabled={busy}>
            {busy ? copy.submit_busy : copy.submit}
          </button>
          <button className="button secondary" type="button" onClick={showExample} disabled={busy}>
            {copy.example_button}
          </button>
        </div>
      </form>

      {exampleText ? (
        <details className="panel" style={{ marginTop: "1rem" }}>
          <summary>{copy.example_summary}</summary>
          <pre style={{ whiteSpace: "pre-wrap" }}>{exampleText}</pre>
        </details>
      ) : null}

      {progress ? (
        <p className="banner" role="status">
          {progress}
        </p>
      ) : null}

      {error ? (
        <p className="banner warn" role="alert">
          {error}
        </p>
      ) : null}

      {result?.score ? (
        <ScoreReport score={result.score} demo={result.demo} message={result.message} sources={result.sources} copy={report} title={paperTitle} />
      ) : null}
    </>
  );
}

async function pollScoreJob(jobId: string, timeoutMessage: string, lostMessage: string): Promise<ScoreResponse> {
  const deadline = Date.now() + 5 * 60 * 1000;
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 2500));
    const response = await fetch(`/api/score/${jobId}`);
    const body = (await response.json()) as ScoreResponse;
    if (body.status === "queued" || body.status === "running") continue;
    if (!response.ok || body.status === "failed" || body.error) {
      return { error: body.error || lostMessage };
    }
    if (body.score) return body;
    return { error: lostMessage };
  }
  return { error: timeoutMessage };
}

function Turnstile({ siteKey }: { siteKey: string }) {
  useEffect(() => {
    const existing = document.querySelector("script[data-rq-turnstile]");
    if (existing) return;
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
    script.async = true;
    script.dataset.rqTurnstile = "1";
    document.body.appendChild(script);
  }, []);
  return <div className="cf-turnstile" data-sitekey={siteKey} />;
}
