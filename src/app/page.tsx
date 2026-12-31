import Link from "next/link";
import { RqDistribution } from "@/components/RqDistribution";
import { loadContent } from "@/lib/content";
import { displayedScoreCount } from "@/lib/score-store";

export const dynamic = "force-dynamic";

interface HomeContent {
  pill: string;
  title: string;
  lede: string;
  score_button: string;
  how_button: string;
  cards: { title: string; text: string }[];
  benchmark_title: string;
  benchmark_text: string;
  benchmark_link_before: string;
  benchmark_link_middle: string;
  benchmark_table_link: string;
  benchmark_link_after: string;
  why_title: string;
  why_text: string;
  norms_text: string;
  privacy_note: string;
  chart_title: string;
  chart_desc: string;
  chart_mean: string;
  chart_axis: string;
  chart_caption: string;
  score_count_label: string;
}

export default async function HomePage() {
  const copy = loadContent<HomeContent>("home");
  const scoreCount = await displayedScoreCount();
  return (
    <>
      <p className="pill">{copy.pill}</p>
      <h1>{copy.title}</h1>
      <p className="lede">{copy.lede}</p>
      <p className="score-count">
        <strong>{scoreCount}</strong> {copy.score_count_label}
      </p>
      <div className="actions">
        <Link className="button" href="/score">
          {copy.score_button}
        </Link>
        <Link className="button secondary" href="/how-it-works">
          {copy.how_button}
        </Link>
      </div>

      <section className="grid" aria-label="What RQ offers">
        {copy.cards.map((card) => (
          <article className="card" key={card.title}>
            <h2>{card.title}</h2>
            <p>{card.text}</p>
          </article>
        ))}
      </section>

      <section className="home-benchmark" aria-labelledby="replication-question">
        <div className="home-benchmark-copy">
          <h2 id="replication-question">{copy.benchmark_title}</h2>
          <p>{copy.benchmark_text}</p>
          <p>
            <Link href="/score">{copy.benchmark_link_before}</Link> {copy.benchmark_link_middle}{" "}
            <Link href="/how-it-works#benchmark-papers">{copy.benchmark_table_link}</Link> {copy.benchmark_link_after}
          </p>
        </div>
        <RqDistribution copy={copy} />
      </section>

      <h2>{copy.why_title}</h2>
      <p>{copy.why_text}</p>
      <p>{copy.norms_text}</p>
      <div className="note">{copy.privacy_note}</div>
    </>
  );
}
