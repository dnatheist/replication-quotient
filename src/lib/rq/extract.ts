import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";
import { MAX_TEXT_CHARS, MAX_UPLOAD_BYTES } from "./limits";

export class ExtractError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export async function textFromUpload(file: File): Promise<string> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new ExtractError("The file is larger than 8 MB. Upload a smaller PDF, DOCX or TXT, or paste the text.", 413);
  }
  const name = file.name.toLowerCase();
  const bytes = new Uint8Array(await file.arrayBuffer());
  let text = "";
  if (name.endsWith(".txt") || file.type === "text/plain") {
    text = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  } else if (name.endsWith(".docx") || file.type.includes("wordprocessingml")) {
    const result = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
    text = result.value;
  } else if (name.endsWith(".pdf") || file.type === "application/pdf") {
    const pdf = await getDocumentProxy(bytes);
    const extracted = await extractText(pdf, { mergePages: true });
    text = Array.isArray(extracted.text) ? extracted.text.join("\n") : String(extracted.text ?? "");
  } else {
    throw new ExtractError("Upload a PDF, DOCX or TXT file, or paste the methods and results.");
  }
  return clipText(text);
}

export function clipText(text: string): string {
  const cleaned = text.replace(/\u0000/g, "").trim();
  if (cleaned.length < 40) {
    throw new ExtractError("Not enough text was found to score. Paste the Materials and Methods and the Results.");
  }
  if (cleaned.length <= MAX_TEXT_CHARS) return cleaned;
  return `${cleaned.slice(0, MAX_TEXT_CHARS)}\n\n[Text truncated at ${MAX_TEXT_CHARS} characters for scoring.]`;
}

export function looksLikeTaxonomy(text: string): boolean {
  const sample = text.slice(0, 8000).toLowerCase();
  const markers = ["sp. nov", "species nova", "gen. nov", "new species", "taxonomic revision", "holotype"];
  const hits = markers.filter((marker) => sample.includes(marker)).length;
  const analysis = /(p\s*[<=>]|anova|regression|confidence interval)/i.test(text);
  return hits >= 2 && !analysis;
}
