const U = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const T = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const TTL = 86400;
const run = async (c: any[]) => {
  const r = await fetch(U + "/pipeline", { method: "POST", headers: { Authorization: "Bearer " + T }, body: JSON.stringify(c) });
  if (!r.ok) throw new Error("redis " + r.status);
  return (await r.json()).map((x: any) => x.result);
};
const J = (o: any, status = 200) => Response.json(o, { status });

export async function POST(req: Request) {
  try {
    if (!U || !T) return J({ error: "ยังไม่ได้เชื่อมฐานข้อมูล Redis" }, 500);
    const b = await req.json().catch(() => ({}));
    const p = String(b.path || "");
    if (!/^rooms(\/[A-Za-z0-9_-]+){1,3}$/.test(p)) return J({ error: "bad path" }, 400);
    const parts = p.split("/"), key = "kp:" + p, idx = "kpi:" + parts.slice(0, -1).join("/");
    if (b.op === "get") { const [v] = await run([["GET", key]]); return J({ data: v ? JSON.parse(v) : null }); }
    if (b.op === "set" || b.op === "update") {
      if (JSON.stringify(b.data || {}).length > 20000) return J({ error: "too big" }, 413);
      let d = b.data || {};
      if (b.op === "update") { const [v] = await run([["GET", key]]); d = { ...(v ? JSON.parse(v) : {}), ...d }; }
      await run([["SET", key, JSON.stringify(d), "EX", TTL], ["SADD", idx, parts.at(-1)], ["EXPIRE", idx, TTL]]);
      return J({ ok: true });
    }
    if (b.op === "list") {
      const [ids] = await run([["SMEMBERS", "kpi:" + p]]);
      if (!ids?.length) return J({ docs: [] });
      const [vals] = await run([["MGET", ...ids.map((i: string) => "kp:" + p + "/" + i)]]);
      return J({ docs: ids.map((id: string, i: number) => ({ id, data: vals[i] ? JSON.parse(vals[i]) : null })).filter((x: any) => x.data) });
    }
    return J({ error: "bad op" }, 400);
  } catch (e: any) { return J({ error: String(e.message || e) }, 500); }
}