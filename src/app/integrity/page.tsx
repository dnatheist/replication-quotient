import { loadContent } from "@/lib/content";

interface IntegrityContent {
  title: string;
  lede: string;
  intro: string;
  note: string;
  links: { name: string; href: string; note: string }[];
}

export const metadata = { title: "Research integrity" };

export default function IntegrityPage() {
  const copy = loadContent<IntegrityContent>("integrity");
  return (
    <>
      <h1>{copy.title}</h1>
      <p className="lede">{copy.lede}</p>
      <p>{copy.intro}</p>
      <ul className="link-list">
        {copy.links.map((link) => (
          <li key={link.href}>
            <a href={link.href}>{link.name}</a> — {link.note}
          </li>
        ))}
      </ul>
      <div className="note">{copy.note}</div>
    </>
  );
}
