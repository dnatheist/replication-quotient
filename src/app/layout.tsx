import type { Metadata } from "next";
import { Source_Sans_3, Source_Serif_4 } from "next/font/google";
import { SiteHeader } from "@/components/SiteHeader";
import { loadContent } from "@/lib/content";
import "./globals.css";

const sans = Source_Sans_3({
  subsets: ["latin"],
  variable: "--font-sans",
});

const serif = Source_Serif_4({
  subsets: ["latin"],
  variable: "--font-serif",
});

interface SiteContent {
  brand: string;
  tagline: string;
  skip: string;
  nav_label: string;
  nav: { href: string; label: string }[];
  footer: string;
  footer_support: string;
  footer_kofi_label: string;
  footer_kofi_url: string;
  footer_x_label: string;
  footer_x_url: string;
  metadata_description: string;
}

const site = loadContent<SiteContent>("site");

export const metadata: Metadata = {
  title: {
    default: site.brand,
    template: `%s · ${site.brand}`,
  },
  description: site.metadata_description,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <meta name="theme-color" content="#0f5c63" />
        <meta property="og:title" content={site.brand} />
        <meta property="og:image" content="/og.jpg" />
        <meta property="og:image:type" content="image/jpeg" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta name="twitter:card" content="summary_large_image" />
      </head>
      <body className={`${sans.variable} ${serif.variable}`}>
        <a className="skip" href="#content">
          {site.skip}
        </a>
        <SiteHeader brand={site.brand} tagline={site.tagline} navLabel={site.nav_label} links={site.nav} />
        <main id="content" className="wrap">
          {children}
        </main>
        <footer className="site-footer">
          <div className="wrap">
            <p>{site.footer}</p>
            <p>
              {site.footer_support}{" "}
              <a href={site.footer_kofi_url} target="_blank" rel="noopener">
                {site.footer_kofi_label}
              </a>
              {" · "}
              <a href={site.footer_x_url} target="_blank" rel="noopener">
                {site.footer_x_label}
              </a>
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
