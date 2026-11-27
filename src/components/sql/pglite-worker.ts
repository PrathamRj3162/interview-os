"use client";

/**
 * Postgres in the browser (PGlite, Apache-2.0) in a module Web Worker; the library comes from jsDelivr at runtime
 * (~3 MB, cached). Each query runs inside BEGIN … ROLLBACK, so nothing a user runs changes the seeded data.
 */
export const PGLITE_VERSION = "0.5.16";
const WORKER = `
let db = null;
async function init(sql) {
  const { PGlite } = await import("https://cdn.jsdelivr.net/npm/@electric-sql/pglite@${PGLITE_VERSION}/dist/index.js");
  db = new PGlite();
  await db.exec(sql);
}
async function run(sql) {
  await db.exec("begin");
  try {
    const r = await db.query(sql, [], { rowMode: "array" });
    return { fields: r.fields.map((f) => ({ name: f.name })), rows: r.rows.slice(0, 500), total: r.rows.length };
  } catch (e) { return { error: String(e && e.message || e) }; }
  finally { try { await db.exec("rollback"); } catch {} }
}
self.onmessage = async (e) => {
  const m = e.data;
  try {
    if (m.type === "init") { await init(m.sql); self.postMessage({ id: m.id, ok: true }); }
    else if (m.type === "query") { self.postMessage({ id: m.id, ok: true, user: await run(m.sql), ref: m.ref ? await run(m.ref) : null }); }
  } catch (err) { self.postMessage({ id: m.id, ok: false, error: String(err && err.message || err) }); }
};
`;

export type QueryOut = { fields: { name: string }[]; rows: unknown[][]; total: number } | { error: string };

export class SqlEngine {
  private worker: Worker;
  private seq = 0;
  private waiting = new Map<number, (d: Record<string, unknown>) => void>();
  ready: Promise<void>;

  constructor(schemaSql: string) {
    this.worker = new Worker(URL.createObjectURL(new Blob([WORKER], { type: "text/javascript" })), { type: "module" });
    this.worker.onmessage = (e) => { const d = e.data; this.waiting.get(d.id)?.(d); this.waiting.delete(d.id); };
    this.ready = this.call({ type: "init", sql: schemaSql }).then((d) => { if (!d.ok) throw new Error(String(d.error)); });
  }

  private call(msg: Record<string, unknown>): Promise<Record<string, unknown>> {
    const id = ++this.seq;
    return new Promise((resolve) => { this.waiting.set(id, resolve); this.worker.postMessage({ ...msg, id }); });
  }

  async query(sql: string, ref?: string): Promise<{ user: QueryOut; ref: QueryOut | null }> {
    await this.ready;
    const d = await this.call({ type: "query", sql, ref });
    if (!d.ok) return { user: { error: String(d.error) }, ref: null };
    return { user: d.user as QueryOut, ref: (d.ref as QueryOut | null) ?? null };
  }

  dispose() { this.worker.terminate(); }
}
