"use client";

import { FormEvent, useState } from "react";

export default function ScoreLogPage() {
  const [token, setToken] = useState("");
  const [error, setError] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const response = await fetch("/api/score-log", { headers: { authorization: `Bearer ${token}` } });
    if (!response.ok) {
      setError("The score log could not be downloaded.");
      return;
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "rq-score-log.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <h1>Score log</h1>
      <p>Download the live-score log. Each row has the UTC time, the RQ and the rubric version.</p>
      <form className="panel" onSubmit={onSubmit}>
        <label htmlFor="token">Download token</label>
        <input id="token" name="token" type="password" value={token} onChange={(event) => setToken(event.target.value)} />
        <div className="actions">
          <button className="button" type="submit">
            Download CSV
          </button>
        </div>
      </form>
      {error ? (
        <p className="banner warn" role="alert">
          {error}
        </p>
      ) : null}
    </>
  );
}
