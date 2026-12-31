import { loadContent } from "@/lib/content";

interface OpenScienceContent {
  title: string;
  lede: string;
  openness_text: string;
  share_title: string;
  order_title: string;
  order: string[];
  closing: string;
  links: { name: string; href: string; note: string }[];
}

export const metadata = { title: "Open science" };

export default function OpenSciencePage() {
  const copy = loadContent<OpenScienceContent>("open-science");
  return (
    <>
      <h1>{copy.title}</h1>
      <p className="lede">{copy.lede}</p>
      <p>{copy.openness_text}</p>

      <h2>{copy.share_title}</h2>
      <ul className="link-list">
        {copy.links.map((link) => (
          <li key={link.href}>
            <a href={link.href}>{link.name}</a> — {link.note}
          </li>
        ))}
      </ul>

      <h2>{copy.order_title}</h2>
      <ol>
        {copy.order.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ol>
      <p>{copy.closing}</p>
    </>
  );
}
