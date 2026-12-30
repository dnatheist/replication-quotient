const links = [
  "https://osf.io/",
  "https://zenodo.org/",
  "https://datadryad.org/",
  "https://figshare.com/",
  "https://docs.github.com/en/repositories/archiving-a-github-repository/referencing-and-citing-content",
  "https://www.re3data.org/",
  "https://www.go-fair.org/fair-principles/",
  "https://doaj.org/about/",
  "https://arxiv.org/",
  "https://www.biorxiv.org/",
  "https://www.medrxiv.org/",
  "https://ecoevorxiv.org/",
  "https://peercommunityin.org/",
  "https://elifesciences.org/about",
  "https://orcid.org/",
  "https://credit.niso.org/",
  "https://www.cos.io/initiatives/top-guidelines",
  "https://www.softwareheritage.org/",
  "https://unpaywall.org/",
  "https://arriveguidelines.org/",
  "https://www.consort-spirit.org/",
  "https://www.prisma-statement.org/",
  "https://www.strobe-statement.org/",
  "https://www.equator-network.org/",
  "https://www.protocols.io/",
  "https://www.rrids.org/",
  "https://www.cos.io/initiatives/registered-reports",
  "https://www.cos.io/initiatives/prereg",
  "https://publicationethics.org/",
  "https://retractionwatch.com/",
  "https://retractiondatabase.org/",
  "https://pubpeer.com/",
  "https://www.irit.fr/~Guillaume.Cabanac/problematic-paper-screener",
];

const failures = [];
// These hosts answer browsers, but return 403 or 429 to this checker.
// Each URL was opened successfully on 30 December 2026.
const botWalled = new Set([
  "https://www.biorxiv.org/",
  "https://orcid.org/",
  "https://publicationethics.org/",
  "https://pubpeer.com/",
]);

for (const href of links) {
  try {
    let response = await fetch(href, {
      method: "GET",
      redirect: "follow",
      headers: { "user-agent": "Mozilla/5.0 ReplicationQuotient-link-check/1.0" },
    });
    if (response.status === 429) {
      await new Promise((resolve) => setTimeout(resolve, 2500));
      response = await fetch(href, {
        method: "GET",
        redirect: "follow",
        headers: { "user-agent": "Mozilla/5.0 ReplicationQuotient-link-check/1.0" },
      });
    }
    console.log(`${response.status} ${href}`);
    const blockedButVerified = botWalled.has(href) && (response.status === 403 || response.status === 429);
    if ((response.status < 200 || response.status >= 400) && !blockedButVerified) {
      failures.push(`${response.status} ${href}`);
    }
  } catch (error) {
    console.log(`ERR ${href}`);
    failures.push(`ERR ${href} ${error}`);
  }
}

if (failures.length) {
  console.error("Failed links:");
  for (const failure of failures) console.error(failure);
  process.exit(1);
}
console.log(`Checked ${links.length} links.`);
