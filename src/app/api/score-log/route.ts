import { scoreLogCsv, scoreLogTokenOk } from "@/lib/score-store";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!scoreLogTokenOk(token)) {
    return new Response("Not found", { status: 404 });
  }
  const csv = await scoreLogCsv();
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="rq-score-log.csv"',
      "cache-control": "no-store",
    },
  });
}
