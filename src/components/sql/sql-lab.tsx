"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, XCircle, Play, Eye, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/form";
import { markProgress } from "@/app/actions/learn";
import { compareResults, type ResultSet } from "@/lib/sql/grade";
import { SqlEngine, type QueryOut } from "./pglite-worker";

type Props = { slug: string; schemaSql: string; tables: string[]; reference: string; ordered: boolean; index: { q: string; a: string }; solved: boolean };

const asSet = (o: QueryOut): ResultSet | null => ("error" in o ? null : { fields: o.fields, rows: o.rows as unknown as Record<string, unknown>[] });

function ResultTable({ out }: { out: QueryOut }) {
  if ("error" in out) return <pre className="rounded bg-bg p-2 text-xs text-danger">{out.error}</pre>;
  return (
    <div className="max-h-72 overflow-auto rounded border border-border">
      <table className="w-full text-xs">
        <thead className="sticky top-0 bg-surface"><tr>{out.fields.map((f, i) => <th key={i} className="border-b border-border px-2 py-1 text-left font-medium">{f.name}</th>)}</tr></thead>
        <tbody>{out.rows.map((r, i) => <tr key={i} className="border-b border-border/50">{r.map((v, j) => <td key={j} className="px-2 py-1 font-mono">{v === null ? <span className="text-muted">NULL</span> : v instanceof Date ? v.toISOString().slice(0, 10) : String(v)}</td>)}</tr>)}</tbody>
      </table>
      <p className="px-2 py-1 text-[11px] text-muted">{out.total} row{out.total === 1 ? "" : "s"}{out.total > out.rows.length ? ` (showing ${out.rows.length})` : ""}</p>
    </div>
  );
}

/** Your query and the reference run in the same in-browser Postgres; result sets are compared (column names ignored). */
export function SqlLab({ slug, schemaSql, tables, reference, ordered, index, solved }: Props) {
  const engine = useRef<SqlEngine | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [sql, setSql] = useState("select ");
  const [out, setOut] = useState<QueryOut | null>(null);
  const [verdict, setVerdict] = useState<{ ok: boolean; reason?: string } | null>(null);
  const [showRef, setShowRef] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(solved);

  useEffect(() => {
    const e = new SqlEngine(schemaSql);
    engine.current = e;
    e.ready.then(() => setStatus("ready"), () => setStatus("error"));
    return () => e.dispose();
  }, [schemaSql]);

  const run = async (check: boolean) => {
    if (!engine.current) return;
    setBusy(true); setVerdict(null);
    const r = await engine.current.query(sql, check ? reference : undefined);
    setOut(r.user);
    if (check) {
      const u = asSet(r.user), ref = r.ref && asSet(r.ref);
      const g = !u ? { ok: false, reason: "Your query has an error." } : !ref ? { ok: false, reason: "Couldn't run the reference." } : compareResults(u, ref, ordered);
      setVerdict(g);
      if (g.ok && !done) { setDone(true); void markProgress({ itemType: "lesson", slug: `sql:${slug}`, done: true }); }
    }
    setBusy(false);
  };
  const preview = async (t: string) => { if (!engine.current) return; setBusy(true); setOut((await engine.current.query(`select * from ${t} limit 50`)).user); setBusy(false); };

  return (
    <div className="space-y-4" data-testid="sql-lab">
      <Card className="space-y-2 p-4">
        <p className="text-sm font-medium">Tables</p>
        <div className="flex flex-wrap gap-2">{tables.map((t) => <Button key={t} size="sm" variant="ghost" disabled={status !== "ready" || busy} onClick={() => preview(t)}>{t}</Button>)}</div>
        <details className="text-xs"><summary className="cursor-pointer text-muted">Schema (CREATE TABLE statements)</summary><pre className="mt-2 overflow-auto rounded bg-bg p-2 font-mono">{schemaSql.split("insert into")[0].trim()}</pre></details>
      </Card>
      <div>
        <label htmlFor="sql" className="text-sm font-medium">Your query (Postgres)</label>
        <Textarea id="sql" rows={8} value={sql} onChange={(e) => setSql(e.target.value)} spellCheck={false} className="mt-1 font-mono text-sm"
          onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter") { e.preventDefault(); void run(true); } }} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {status === "loading" && <span className="flex items-center gap-1 text-xs text-muted"><Loader2 className="size-3.5 animate-spin" aria-hidden />Starting Postgres in your browser (one-time ~3 MB)…</span>}
        {status === "error" && <span className="text-xs text-danger">Couldn&apos;t start the in-browser database. Check your connection and reload.</span>}
        <Button size="sm" variant="secondary" disabled={status !== "ready" || busy} onClick={() => run(false)}><Play className="size-4" aria-hidden />Run</Button>
        <Button size="sm" disabled={status !== "ready" || busy} onClick={() => run(true)}>Check answer</Button>
        {done && <span className="flex items-center gap-1 text-xs text-success"><CheckCircle2 className="size-4" aria-hidden />Solved</span>}
      </div>
      {verdict && (
        <p role="status" className={`flex items-center gap-2 text-sm ${verdict.ok ? "text-success" : "text-danger"}`} data-testid="sql-verdict">
          {verdict.ok ? <CheckCircle2 className="size-4" aria-hidden /> : <XCircle className="size-4" aria-hidden />}
          {verdict.ok ? "Correct — your result matches." : verdict.reason}
        </p>
      )}
      {out && <ResultTable out={out} />}
      <Card className="p-4 text-sm">
        <p className="font-medium">Follow-up: {index.q}</p>
        {(done || showRef) ? <p className="mt-1 text-muted">{index.a}</p> : null}
        {(done || showRef) && <pre className="mt-2 overflow-auto rounded bg-bg p-2 font-mono text-xs" data-testid="sql-reference">{reference}</pre>}
        {!done && !showRef && <Button size="sm" variant="ghost" className="mt-2" onClick={() => setShowRef(true)}><Eye className="size-4" aria-hidden />Show a reference answer</Button>}
      </Card>
    </div>
  );
}
