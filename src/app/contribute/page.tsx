import { loadContent } from "@/lib/content";

interface ContributeContent {
  title: string;
  lede: string;
  version_title: string;
  version_text: string;
  version_note: string;
  norms_title: string;
  norms_text: string;
  useful_title: string;
  useful: string[];
  weights_note: string;
  contact_note: string;
  repo_url: string;
  repo_label: string;
  support_title: string;
  support_before: string;
  support_kofi_label: string;
  support_kofi_url: string;
}

export const metadata = { title: "Contribute" };

export default function ContributePage() {
  const copy = loadContent<ContributeContent>("contribute");
  return (
    <>
      <h1>{copy.title}</h1>
      <p className="lede">{copy.lede}</p>
      <h2>{copy.version_title}</h2>
      <p>{copy.version_text}</p>
      <p>{copy.version_note}</p>
      <h2>{copy.norms_title}</h2>
      <p>{copy.norms_text}</p>
      <h2>{copy.useful_title}</h2>
      <ul>
        {copy.useful.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <p>{copy.weights_note}</p>
      <p>
        {copy.contact_note}{" "}
        <a href={copy.repo_url}>{copy.repo_label}</a>
      </p>
      <h2>{copy.support_title}</h2>
      <p>
        {copy.support_before}
        <a href={copy.support_kofi_url} target="_blank" rel="noopener">
          {copy.support_kofi_label}
        </a>
      </p>
    </>
  );
}
