"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  ["/", "Home"],
  ["/score", "Score a paper"],
  ["/how-it-works", "How RQ works"],
  ["/improve", "Improve replicability"],
  ["/open-science", "Open science"],
  ["/integrity", "Research integrity"],
  ["/contribute", "Contribute"],
  ["/about", "About"],
] as const;

export function SiteHeader() {
  const pathname = usePathname();
  return (
    <header className="site-header">
      <div className="wrap header-row">
        <Link className="brand" href="/">
          <strong>Replication Quotient</strong>
          <span>RQ · make methods easier to repeat</span>
        </Link>
        <nav aria-label="Primary">
          <ul>
            {links.map(([href, label]) => (
              <li key={href}>
                <Link href={href} aria-current={pathname === href ? "page" : undefined}>
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
