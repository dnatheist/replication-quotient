import fs from "node:fs";
import path from "node:path";
import yaml from "yaml";

const contentDir = path.join(process.cwd(), "content");

export function loadContent<T>(name: string): T {
  const file = path.join(contentDir, `${name}.yaml`);
  return yaml.parse(fs.readFileSync(file, "utf8")) as T;
}

export function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? `{${key}}`));
}
