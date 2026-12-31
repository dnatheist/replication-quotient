"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function SiteHeader({
  brand,
  tagline,
  navLabel,
  links,
}: {
  brand: string;
  tagline: string;
  navLabel: string;
  links: { href: string; label: string }[];
}) {
  const pathname = usePathname();
  return (
    <header className="site-header">
      <div className="wrap header-row">
        <Link className="brand" href="/">
          <strong>{brand}</strong>
          <span>{tagline}</span>
        </Link>
        <nav aria-label={navLabel}>
          <ul>
            {links.map((link) => (
              <li key={link.href}>
                <Link href={link.href} aria-current={pathname === link.href ? "page" : undefined}>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
