import { integrityLinks } from "@/lib/site-links";

export const metadata = { title: "Research integrity" };

export default function IntegrityPage() {
  return (
    <>
      <h1>Research integrity</h1>
      <p className="lede">
        RQ is about making honest work easier to repeat. It is not a fraud detector. This is the only page on the site that
        discusses misconduct.
      </p>
      <p>
        Most papers are written in good faith and still leave a reader unsure how to repeat a step. Clear methods help those
        authors. Separately, the research community has places to report concerns, read retractions, and discuss papers after
        publication.
      </p>
      <ul className="link-list">
        {integrityLinks.map((link) => (
          <li key={link.href}>
            <a href={link.href}>{link.name}</a> — {link.note}
          </li>
        ))}
      </ul>
      <div className="note">
        An integrity flag may sit beside an RQ, always linked to its source. It never changes the RQ. A documentation score and
        an integrity note answer different questions.
      </div>
    </>
  );
}
