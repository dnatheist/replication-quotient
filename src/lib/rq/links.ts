import dns from "node:dns/promises";
import net from "node:net";
import { LINK_TIMEOUT_MS, MAX_LINK_BYTES, MAX_METHOD_LINKS } from "./limits";

const REPOSITORY_HOSTS = [
  "osf.io",
  "zenodo.org",
  "datadryad.org",
  "dryad.org",
  "figshare.com",
  "github.com",
  "gitlab.com",
  "ncbi.nlm.nih.gov",
  "ebi.ac.uk",
  "pangaea.de",
];

export interface FollowedLink {
  url: string;
  kind: "repository" | "cited method" | "other link";
  status: "opened" | "could not open" | "not needed";
  note?: string;
  text?: string;
}

export function extractUrls(text: string): string[] {
  const matches = text.match(/https?:\/\/[^\s)\]>'"]+/gi) ?? [];
  const cleaned = matches.map((url) => url.replace(/[.,;:]+$/, ""));
  return [...new Set(cleaned)].slice(0, 20);
}

export function isRepositoryUrl(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return REPOSITORY_HOSTS.some((item) => host === item || host.endsWith(`.${item}`));
  } catch {
    return false;
  }
}

function isPrivateIp(ip: string): boolean {
  if (net.isIP(ip) === 0) return true;
  if (ip === "127.0.0.1" || ip === "::1" || ip === "0.0.0.0") return true;
  if (ip.startsWith("10.") || ip.startsWith("192.168.") || ip.startsWith("169.254.") || ip.startsWith("127.")) return true;
  const parts = ip.split(".").map(Number);
  if (parts.length === 4 && parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
  if (ip.startsWith("fc") || ip.startsWith("fd") || ip.startsWith("fe80")) return true;
  return false;
}

async function assertPublicUrl(url: URL): Promise<void> {
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Only http and https links can be opened.");
  }
  if (url.username || url.password) throw new Error("Links with credentials are not opened.");
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
    throw new Error("Local links are not opened.");
  }
  if (net.isIP(host)) {
    if (isPrivateIp(host)) throw new Error("Private network links are not opened.");
    return;
  }
  const records = await dns.lookup(host, { all: true });
  if (records.length === 0 || records.some((record) => isPrivateIp(record.address))) {
    throw new Error("The link resolves to a private or unknown address.");
  }
}

async function fetchOnce(url: string): Promise<{ finalUrl: string; text: string }> {
  let current = new URL(url);
  for (let hop = 0; hop < 3; hop += 1) {
    await assertPublicUrl(current);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), LINK_TIMEOUT_MS);
    try {
      const response = await fetch(current, {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: { "user-agent": "ReplicationQuotient/1.0 (methods check; one link deep)" },
      });
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("location");
        if (!location) throw new Error("Redirect without a location.");
        current = new URL(location, current);
        continue;
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const length = Number(response.headers.get("content-length") || "0");
      if (length > MAX_LINK_BYTES) throw new Error("The linked page is too large.");
      const buffer = Buffer.from(await response.arrayBuffer());
      if (buffer.byteLength > MAX_LINK_BYTES) throw new Error("The linked page is too large.");
      const raw = buffer.toString("utf8");
      const text = raw
        .replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 20_000);
      return { finalUrl: current.toString(), text };
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error("Too many redirects.");
}

export async function followMethodLinks(text: string): Promise<FollowedLink[]> {
  const urls = extractUrls(text);
  const results: FollowedLink[] = [];
  let opened = 0;
  for (const url of urls) {
    if (isRepositoryUrl(url)) {
      results.push({
        url,
        kind: "repository",
        status: "not needed",
        note: "Repository links count for openness until shown otherwise, and are not treated as method links.",
      });
      continue;
    }
    if (opened >= MAX_METHOD_LINKS) {
      results.push({
        url,
        kind: "cited method",
        status: "could not open",
        note: "Only a few cited links are opened on a public score. Unopened cited methods are scored partial under the existing rule.",
      });
      continue;
    }
    opened += 1;
    try {
      const fetched = await fetchOnce(url);
      results.push({
        url: fetched.finalUrl,
        kind: "cited method",
        status: "opened",
        text: fetched.text,
        note: "Opened one level deep. Links inside this page were not followed.",
      });
    } catch {
      results.push({
        url,
        kind: "cited method",
        status: "could not open",
        note: "The cited method could not be opened. Under the rubric this is scored partial, not no, unless the paper itself shows the detail is missing.",
      });
    }
  }
  return results;
}
