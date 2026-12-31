import { loadContent } from "@/lib/content";

interface LinkItem {
  name: string;
  href: string;
  note: string;
}

interface ImproveContent {
  title: string;
  lede: string;
  checklists_title: string;
  checklists_text: string;
  share_title: string;
  share_text: string;
  prereg_title: string;
  prereg_text: string;
  power_title: string;
  power_text: string;
  software_title: string;
  software_text: string;
  protocols_title: string;
  protocols_text: string;
  checklist_links: LinkItem[];
  protocol_links: LinkItem[];
  prereg_links: LinkItem[];
}

export const metadata = { title: "Improve replication" };

function LinkList({ links }: { links: LinkItem[] }) {
  return (
    <ul className="link-list">
      {links.map((link) => (
        <li key={link.href}>
          <a href={link.href}>{link.name}</a> — {link.note}
        </li>
      ))}
    </ul>
  );
}

export default function ImprovePage() {
  const copy = loadContent<ImproveContent>("improve");
  return (
    <>
      <h1>{copy.title}</h1>
      <p className="lede">{copy.lede}</p>

      <h2>{copy.checklists_title}</h2>
      <p>{copy.checklists_text}</p>
      <LinkList links={copy.checklist_links} />

      <h2>{copy.share_title}</h2>
      <p>{copy.share_text}</p>

      <h2>{copy.prereg_title}</h2>
      <p>{copy.prereg_text}</p>
      <LinkList links={copy.prereg_links} />

      <h2>{copy.power_title}</h2>
      <p>{copy.power_text}</p>

      <h2>{copy.software_title}</h2>
      <p>{copy.software_text}</p>

      <h2>{copy.protocols_title}</h2>
      <LinkList links={copy.protocol_links} />
      <p>{copy.protocols_text}</p>
    </>
  );
}
