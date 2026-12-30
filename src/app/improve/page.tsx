import { improveLinks } from "@/lib/site-links";

export const metadata = { title: "Improve replicability" };

export default function ImprovePage() {
  return (
    <>
      <h1>Improve replicability</h1>
      <p className="lede">
        Small reporting choices make a paper easier to repeat. Use the checklist that fits the study, share the data and code,
        and write the methods so a reader does not have to guess.
      </p>

      <h2>Reporting checklists</h2>
      <p>
        A checklist will not replace a clear Methods section, but it catches the items readers look for. Start with the EQUATOR
        Network, then use the guideline for the study type.
      </p>
      <ul className="link-list">
        {improveLinks.slice(0, 5).map((link) => (
          <li key={link.href}>
            <a href={link.href}>{link.name}</a> — {link.note}
          </li>
        ))}
      </ul>

      <h2>Share data and code</h2>
      <p>
        Put the data and analysis code in a repository, and cite the DOI or stable link in the paper. A supplement is useful; a
        repository is easier for the next person to find and reuse. Say which files reproduce which figures and tables.
      </p>

      <h2>Preregistration and Registered Reports</h2>
      <p>
        Preregistration records the question, design and analysis before the results are known. A Registered Report goes further:
        the methods are reviewed before the study is done. Both reduce the temptation to reshape the analysis after seeing the
        outcome.
      </p>
      <ul className="link-list">
        {improveLinks.slice(7).map((link) => (
          <li key={link.href}>
            <a href={link.href}>{link.name}</a> — {link.note}
          </li>
        ))}
      </ul>

      <h2>Power and sample size</h2>
      <p>
        Say how the sample size was chosen, and count independent units rather than repeated measurements of the same units. If
        the study is small, report that plainly and keep the claims in proportion. Descriptive studies can still be valuable;
        they should not borrow the language of significance tests they did not run.
      </p>

      <h2>Versioned software and environments</h2>
      <p>
        Name the software and packages. Where it matters, record versions, and keep a lockfile or environment file with the code.
        A reader who can recreate the computing environment can rerun the analysis.
      </p>

      <h2>Protocols and resource identifiers</h2>
      <ul className="link-list">
        {improveLinks.slice(5, 7).map((link) => (
          <li key={link.href}>
            <a href={link.href}>{link.name}</a> — {link.note}
          </li>
        ))}
      </ul>
      <p>
        If a method is long, deposit the protocol and summarise it in the paper. RQ follows a cited method only one level, so a
        short summary in the paper helps every reader, including those who cannot open the source.
      </p>
    </>
  );
}
