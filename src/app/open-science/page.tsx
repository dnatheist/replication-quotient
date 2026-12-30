import { openScienceLinks } from "@/lib/site-links";

export const metadata = { title: "Open science" };

export default function OpenSciencePage() {
  return (
    <>
      <h1>Open science</h1>
      <p className="lede">
        Replication is easier when the paper, the data and the code can be read and reused. This site supports open science,
        open publishing and open data, and it keeps those choices visible without folding them into the RQ.
      </p>
      <p>
        Openness is reported as its own score out of 13: data, code and open access. A repository link counts positively until it
        is shown to be broken, empty or restricted. Sharing does not inflate RQ, and a paywall does not lower it. The two answer
        different questions, and both are worth doing well.
      </p>

      <h2>Where to share and publish</h2>
      <ul className="link-list">
        {openScienceLinks.map((link) => (
          <li key={link.href}>
            <a href={link.href}>{link.name}</a> — {link.note}
          </li>
        ))}
      </ul>

      <h2>A practical order</h2>
      <ol>
        <li>Give the paper a preprint if the field and the journal allow it, so the work can be read while review is under way.</li>
        <li>Deposit data in a repository that issues a DOI, and cite that DOI in the paper.</li>
        <li>Archive the analysis code, for example with a GitHub release linked to Zenodo, or with Software Heritage.</li>
        <li>Use ORCID for authors and CRediT for who did what.</li>
        <li>Choose a journal listed in DOAJ if open access is the goal, and use Unpaywall to find a legal open copy of related work.</li>
      </ol>
      <p>
        FAIR data are findable, accessible, interoperable and reusable. re3data helps you choose a repository that fits the
        discipline. Peer Community In and the eLife model are examples of review that can sit beside, or in place of, a
        traditional journal decision.
      </p>
    </>
  );
}
