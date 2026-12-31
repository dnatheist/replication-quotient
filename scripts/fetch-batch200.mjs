import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";

const root = "/workspace/data/rescore-cache";
const selection = JSON.parse(fs.readFileSync("/workspace/data/benchmark/batch200_selection.json", "utf8"));
const rawRoot = "/tmp/batch200-raw";
fs.mkdirSync(rawRoot, { recursive: true });
fs.mkdirSync(path.join(root, "papers"), { recursive: true });

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchBuf(url) {
  const response = await fetch(url, {
    headers: { "user-agent": "Mozilla/5.0 replication-quotient-rescore/0.1" },
    redirect: "follow",
  });
  const buf = Buffer.from(await response.arrayBuffer());
  return { ok: response.ok, status: response.status, type: response.headers.get("content-type") || "", buf };
}

function looksLikeFile(buf, type) {
  if (!buf.length) return false;
  const head = buf.slice(0, 30).toString("utf8").toLowerCase();
  if (head.includes("<!doctype") || head.includes("<html") || head.includes("preparing to download")) return false;
  if (type.includes("text/html")) return false;
  return true;
}

function xmlToText(xml) {
  return xml
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<\/(p|title|sec|article-title|abstract|caption|td|th|tr|supplementary-material)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function convertBuffer(name, buf) {
  const lower = name.toLowerCase();
  if (buf.slice(0, 4).toString() === "%PDF" || lower.endsWith(".pdf")) {
    const pdf = await getDocumentProxy(new Uint8Array(buf));
    const extracted = await extractText(pdf, { mergePages: true });
    return Array.isArray(extracted.text) ? extracted.text.join("\n") : String(extracted.text ?? "");
  }
  if (lower.endsWith(".docx") || (buf.slice(0, 2).toString() === "PK" && !lower.endsWith(".xlsx") && !lower.endsWith(".zip"))) {
    try {
      const result = await mammoth.extractRawText({ buffer: buf });
      if (result.value.trim()) return result.value;
    } catch {
      // Fall through to zip text extraction.
    }
  }
  if (buf.slice(0, 2).toString() === "PK") {
    const tmpFile = path.join(rawRoot, name.replace(/[^\w.-]+/g, "_"));
    const tmpDir = `${tmpFile}.unzip`;
    fs.writeFileSync(tmpFile, buf);
    fs.mkdirSync(tmpDir, { recursive: true });
    execFileSync("unzip", ["-o", "-q", tmpFile, "-d", tmpDir]);
    if (fs.existsSync(path.join(tmpDir, "word", "document.xml"))) {
      const result = await mammoth.extractRawText({ buffer: buf });
      return result.value;
    }
    const chunks = [];
    const walk = (dir) => {
      for (const entry of fs.readdirSync(dir)) {
        const full = path.join(dir, entry);
        if (fs.statSync(full).isDirectory()) walk(full);
        else if (/\.(xml|txt|csv)$/i.test(entry)) chunks.push(xmlToText(fs.readFileSync(full, "utf8")));
      }
    };
    walk(tmpDir);
    return chunks.join("\n\n");
  }
  if (/\.(txt|csv|tsv)$/.test(lower)) return buf.toString("utf8");
  return null;
}

function supplementNames(xml) {
  const names = [];
  for (const match of xml.matchAll(/<supplementary-material[\s\S]*?<\/supplementary-material>/g)) {
    const block = match[0];
    const href = block.match(/xlink:href="([^"]+)"/)?.[1];
    if (href && !href.startsWith("http")) names.push(href);
  }
  return [...new Set(names)];
}

function candidateUrls(paper, name) {
  const urls = [];
  const article = paper.doi?.split(".").pop();
  if (paper.journal === "PLOS ONE") {
    const sid = name.replace(/\.(tif|tiff|pdf|docx|xlsx|csv|txt)$/i, "");
    urls.push(`https://journals.plos.org/plosone/article/file?id=${paper.doi}.${sid.includes(".s") ? sid.split(".").pop() : sid}&type=supplementary`);
    const sMatch = name.match(/\.s(\d+)/i);
    if (sMatch) {
      urls.push(`https://journals.plos.org/plosone/article/file?id=${paper.doi}.s${sMatch[1].padStart(3, "0")}&type=supplementary`);
    }
  }
  if (paper.journal === "PeerJ" && article) {
    urls.push(`https://peerj.com/articles/${article}/${name}`);
    urls.push(`https://dfzljdn9uc3pi.cloudfront.net/${paper.year}/${article}/1/${name}`);
  }
  urls.push(`https://www.ncbi.nlm.nih.gov/pmc/articles/${paper.pmcid}/bin/${name}`);
  urls.push(`https://pmc.ncbi.nlm.nih.gov/articles/${paper.pmcid}/bin/${name}`);
  urls.push(`https://europepmc.org/articles/${paper.pmcid}/bin/${name}`);
  return [...new Set(urls)];
}

const summary = [];
const logRows = [];

for (const paper of selection.papers) {
  const record = {
    id: paper.id,
    journal: paper.journal,
    doi: paper.doi,
    pmcid: paper.pmcid,
    title: paper.title,
    year: paper.year,
    stratum: paper.stratum,
    text: false,
    supplements: [],
    could_not_open: [],
  };
  const pmcnum = paper.pmcid.replace(/^PMC/, "");
  try {
    const got = await fetchBuf(
      `https://www.ncbi.nlm.nih.gov/pmc/oai/oai.cgi?verb=GetRecord&identifier=oai:pubmedcentral.nih.gov:${pmcnum}&metadataPrefix=pmc`,
    );
    if (!got.ok) throw new Error(`OAI HTTP ${got.status}`);
    const xml = got.buf.toString("utf8");
    const text = xmlToText(xml);
    if (text.length < 500) throw new Error(`full text too short (${text.length})`);
    fs.writeFileSync(
      path.join(root, "papers", `${paper.id}.md`),
      `${paper.journal} ${paper.year}\n${paper.title}\nDOI ${paper.doi}\n${paper.pmcid}\n\n${text}\n`,
    );
    record.text = true;
    record.text_chars = text.length;
    const names = supplementNames(xml);
    const outDir = path.join(root, "supplements", paper.id);
    fs.mkdirSync(outDir, { recursive: true });
    if (names.length === 0) record.supplements_note = "no supplementary-material file listed in the PMC record";
    for (const name of names) {
      let saved = false;
      let last = "could not open";
      for (const url of candidateUrls(paper, name)) {
        try {
          const file = await fetchBuf(url);
          if (!file.ok || !looksLikeFile(file.buf, file.type)) {
            last = `could not open (HTTP ${file.status}, ${file.type || "unknown type"})`;
            continue;
          }
          let status = "not converted";
          try {
            const converted = await convertBuffer(name, file.buf);
            if (converted && converted.trim()) {
              fs.writeFileSync(path.join(outDir, `${name}.txt`), converted.slice(0, 60000));
              status = "converted";
            } else {
              status = `not converted (${path.extname(name).slice(1) || file.type || "binary"})`;
            }
          } catch (error) {
            status = `could not convert: ${error instanceof Error ? error.message : String(error)}`;
          }
          record.supplements.push({ file: name, status, url });
          logRows.push(`${paper.id},${name},${status}`);
          if (status !== "converted") record.could_not_open.push(`${name}: ${status}`);
          saved = true;
          break;
        } catch (error) {
          last = error instanceof Error ? error.message : String(error);
        }
      }
      if (!saved) {
        record.supplements.push({ file: name, status: "could not open" });
        record.could_not_open.push(`${name}: ${last}`);
        logRows.push(`${paper.id},${name},could not open`);
      }
    }
  } catch (error) {
    record.text_error = error instanceof Error ? error.message : String(error);
    record.could_not_open.push(`full text ${paper.pmcid}`);
  }
  summary.push(record);
  console.log(
    paper.id,
    record.text ? `text ${record.text_chars}` : `TEXT FAIL ${record.text_error}`,
    `supps ${record.supplements.filter((row) => row.status === "converted").length}/${record.supplements.length}`,
  );
  await sleep(150);
}

const logFile = path.join(root, "supplements", "_conversion_log.csv");
const existing = fs.existsSync(logFile) ? fs.readFileSync(logFile, "utf8").trim().split(/\r?\n/) : ["paper_id,file,status"];
const kept = existing.filter((line, index) => index === 0 || !/^(p20|o20)-/.test(line));
fs.writeFileSync(logFile, [...kept, ...logRows].join("\n") + "\n");
fs.writeFileSync(path.join(root, "batch200.json"), JSON.stringify(summary, null, 2));
console.log("texts", summary.filter((row) => row.text).length, "of", summary.length);
