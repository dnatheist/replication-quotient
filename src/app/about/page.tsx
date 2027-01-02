import { loadContent } from "@/lib/content";

interface AboutContent {
  title: string;
  lede: string;
  intro: string;
  practice_title: string;
  practice_paragraphs: string[];
  practice_headers: string[];
  practice_rows: { title: string; href: string; suffix: string; year: string; rq: string; change: string }[];
  practice_close: string;
  contact_title: string;
  contact_text: string;
  licences_title: string;
  licences_text: string;
  support_title: string;
  support_before: string;
  support_kofi_label: string;
  support_kofi_url: string;
  support_middle: string;
  support_x_label: string;
  support_x_url: string;
  support_email_before: string;
  support_email: string;
  support_after: string;
}

export const metadata = { title: "About" };

export default function AboutPage() {
  const copy = loadContent<AboutContent>("about");
  return (
    <>
      <h1>{copy.title}</h1>
      <p className="lede">{copy.lede}</p>
      <p>{copy.intro}</p>
      <h2>{copy.practice_title}</h2>
      {copy.practice_paragraphs.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              {copy.practice_headers.map((header) => (
                <th key={header}>{header}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {copy.practice_rows.map((row) => (
              <tr key={row.href}>
                <td data-label={copy.practice_headers[0]}>
                  <a href={row.href}>{row.title}</a>
                  {row.suffix}
                </td>
                <td data-label={copy.practice_headers[1]}>{row.year}</td>
                <td data-label={copy.practice_headers[2]}>{row.rq}</td>
                <td data-label={copy.practice_headers[3]}>{row.change}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>{copy.practice_close}</p>
      <h2>{copy.contact_title}</h2>
      <p>{copy.contact_text}</p>
      <h2>{copy.licences_title}</h2>
      <p>{copy.licences_text}</p>
      <h2>{copy.support_title}</h2>
      <p>
        {copy.support_before}
        <a href={copy.support_kofi_url} target="_blank" rel="noopener">
          {copy.support_kofi_label}
        </a>
        {copy.support_middle}
        <a href={copy.support_x_url} target="_blank" rel="noopener">
          {copy.support_x_label}
        </a>
        {copy.support_email_before}
        <a href={`mailto:${copy.support_email}`}>{copy.support_email}</a>
        {copy.support_after}
      </p>
    </>
  );
}
