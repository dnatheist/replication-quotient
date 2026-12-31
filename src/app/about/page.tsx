import { loadContent } from "@/lib/content";

interface AboutContent {
  title: string;
  lede: string;
  intro: string;
  contact_title: string;
  contact_text: string;
  licences_title: string;
  licences_text: string;
}

export const metadata = { title: "About" };

export default function AboutPage() {
  const copy = loadContent<AboutContent>("about");
  return (
    <>
      <h1>{copy.title}</h1>
      <p className="lede">{copy.lede}</p>
      <p>{copy.intro}</p>
      <h2>{copy.contact_title}</h2>
      <p>{copy.contact_text}</p>
      <h2>{copy.licences_title}</h2>
      <p>{copy.licences_text}</p>
    </>
  );
}
