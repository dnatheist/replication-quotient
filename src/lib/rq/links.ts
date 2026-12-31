import dns from "node:dns/promises";
import http from "node:http";
import https from "node:https";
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

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return null;
  return ((parts[0] << 24) >>> 0) + (parts[1] << 16) + (parts[2] << 8) + parts[3];
}

function inCidr(ip: number, base: string, bits: number): boolean {
  const start = ipv4ToInt(base);
  if (start === null) return false;
  const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
  return (ip & mask) === (start & mask);
}

function mappedIpv4(ip: string): string | null {
  const lower = ip.toLowerCase();
  const dotted = lower.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (dotted) return dotted[1];
  const hex = lower.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (!hex) return null;
  const high = Number.parseInt(hex[1], 16);
  const low = Number.parseInt(hex[2], 16);
  return `${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`;
}

export function isPrivateIp(ip: string): boolean {
  const mapped = mappedIpv4(ip);
  if (mapped) return isPrivateIp(mapped);
  if (net.isIP(ip) === 4) {
    const value = ipv4ToInt(ip);
    if (value === null) return true;
    return (
      inCidr(value, "0.0.0.0", 8) ||
      inCidr(value, "10.0.0.0", 8) ||
      inCidr(value, "100.64.0.0", 10) ||
      inCidr(value, "127.0.0.0", 8) ||
      inCidr(value, "169.254.0.0", 16) ||
      inCidr(value, "172.16.0.0", 12) ||
      inCidr(value, "192.0.0.0", 24) ||
      inCidr(value, "192.0.2.0", 24) ||
      inCidr(value, "192.168.0.0", 16) ||
      inCidr(value, "198.18.0.0", 15) ||
      inCidr(value, "198.51.100.0", 24) ||
      inCidr(value, "203.0.113.0", 24) ||
      inCidr(value, "224.0.0.0", 4) ||
      inCidr(value, "240.0.0.0", 4)
    );
  }
  if (net.isIP(ip) === 6) {
    const lower = ip.toLowerCase();
    return (
      lower === "::" ||
      lower === "::1" ||
      lower.startsWith("fc") ||
      lower.startsWith("fd") ||
      lower.startsWith("fe80:") ||
      lower.startsWith("ff") ||
      lower.startsWith("2001:db8:")
    );
  }
  return true;
}

interface PinnedTarget {
  url: URL;
  address: string;
  family: number;
}

async function pinPublicUrl(url: URL): Promise<PinnedTarget> {
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Only http and https links can be opened.");
  }
  if (url.username || url.password) throw new Error("Links with credentials are not opened.");
  const port = url.port || (url.protocol === "https:" ? "443" : "80");
  if (port !== "80" && port !== "443") throw new Error("Only the usual web ports can be opened.");
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
    throw new Error("Local links are not opened.");
  }
  if (net.isIP(host)) {
    if (isPrivateIp(host)) throw new Error("Private network links are not opened.");
    return { url, address: host, family: net.isIP(host) };
  }
  const records = await dns.lookup(host, { all: true, verbatim: true });
  if (records.length === 0 || records.some((record) => isPrivateIp(record.address))) {
    throw new Error("The link resolves to a private or unknown address.");
  }
  const chosen = records[0];
  return { url, address: chosen.address, family: chosen.family };
}

function requestPinned(target: PinnedTarget, signal: AbortSignal): Promise<{ status: number; location: string | null; body: Buffer }> {
  const lib = target.url.protocol === "https:" ? https : http;
  return new Promise((resolve, reject) => {
    const req = lib.request(
      {
        protocol: target.url.protocol,
        hostname: target.url.hostname,
        servername: target.url.hostname,
        port: target.url.port || (target.url.protocol === "https:" ? 443 : 80),
        path: `${target.url.pathname}${target.url.search}`,
        method: "GET",
        headers: {
          host: target.url.host,
          "user-agent": "ReplicationQuotient/1.0 (methods check; one link deep)",
        },
        lookup: (_hostname, options, callback) => {
          if (options.all) {
            callback(null, [{ address: target.address, family: target.family }]);
            return;
          }
          callback(null, target.address, target.family);
        },
      },
      (response) => {
        const chunks: Buffer[] = [];
        let size = 0;
        response.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > MAX_LINK_BYTES) {
            req.destroy();
            reject(new Error("The linked page is too large."));
            return;
          }
          chunks.push(chunk);
        });
        response.on("end", () => {
          resolve({
            status: response.statusCode ?? 0,
            location: response.headers.location ?? null,
            body: Buffer.concat(chunks),
          });
        });
      },
    );
    const onAbort = () => {
      req.destroy();
      reject(new Error("The link timed out."));
    };
    if (signal.aborted) onAbort();
    else signal.addEventListener("abort", onAbort, { once: true });
    req.on("error", reject);
    req.end();
  });
}

async function fetchOnce(url: string): Promise<{ finalUrl: string; text: string }> {
  let current = new URL(url);
  for (let hop = 0; hop < 3; hop += 1) {
    const target = await pinPublicUrl(current);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), LINK_TIMEOUT_MS);
    try {
      const response = await requestPinned(target, controller.signal);
      if (response.status >= 300 && response.status < 400) {
        if (!response.location) throw new Error("Redirect without a location.");
        current = new URL(response.location, current);
        continue;
      }
      if (response.status < 200 || response.status >= 300) throw new Error(`HTTP ${response.status}`);
      const raw = response.body.toString("utf8");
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
