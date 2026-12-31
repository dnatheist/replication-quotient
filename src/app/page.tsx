import Link from "next/link";
import { RqDistribution } from "@/components/RqDistribution";

export default function HomePage() {
  return (
    <>
      <p className="pill">A benchmark for better papers</p>
      <h1>Could a reader repeat your Results from your Methods?</h1>
      <p className="lede">
        The Replication Quotient (RQ) is a practical score for authors. Upload or paste the methods and results of a paper or
        draft, and get an RQ, a breakdown by criterion, and specific suggestions for making the work easier to replicate.
      </p>
      <div className="actions">
        <Link className="button" href="/score">
          Score a paper
        </Link>
        <Link className="button secondary" href="/how-it-works">
          See how RQ works
        </Link>
      </div>

      <section className="grid" aria-label="What RQ offers">
        <article className="card">
          <h2>Built for authors</h2>
          <p>
            RQ asks one question: are the design, procedures, analysis and results reported clearly enough for an honest reader
            to redo the work? A higher score means the documentation is easier to follow.
          </p>
        </article>
        <article className="card">
          <h2>Suggestions, not a verdict</h2>
          <p>
            Each missed or partial check maps to a plain-language tip. The aim is a stronger draft, a clearer supplement, and a
            paper that other scientists can build on.
          </p>
        </article>
        <article className="card">
          <h2>Open by design</h2>
          <p>
            Open data, open code and open publishing make replication possible. RQ reports an openness score beside the RQ, and
            never mixes the two. The site points to repositories, preprint servers and open publishing routes.
          </p>
        </article>
      </section>

      <section className="home-benchmark" aria-labelledby="replication-question">
        <div className="home-benchmark-copy">
          <h2 id="replication-question">How readily can your work be replicated?</h2>
          <p>
            The curve is the spread of RQ scores in the current benchmark. The solid line is the mean. The dashed lines mark one
            standard deviation either side of that mean.
          </p>
          <p>
            <Link href="/score">Score a paper</Link> to see where a draft sits on this scale. The{" "}
            <Link href="/how-it-works#benchmark-papers">benchmark table</Link> lists each paper, any RQ range, and papers scored from one reading.
          </p>
        </div>
        <RqDistribution />
      </section>

      <h2>Why replicability matters</h2>
      <p>
        Science moves faster when the next person can see what was done, with which samples, settings and analyses. Clear
        methods help reviewers, help students, and help the original authors when they return to a study years later. RQ is a
        checklist with a scale, calibrated on papers that have already been scored, so an author can see where a draft sits and
        how it might be improved.
      </p>
      <p>
        Norms are set across fields. A paper is compared with the benchmark as a whole. More well-documented papers are welcome:
        scores are not forced onto a curve.
      </p>
      <div className="note">
        Uploaded drafts and results are processed in memory and are never stored. There is no database of submissions, and the
        site does not log paper content.
      </div>
    </>
  );
}
