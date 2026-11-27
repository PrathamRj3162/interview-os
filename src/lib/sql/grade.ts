/**
 * Result-set comparison for the SQL lab (used in the browser and in CI). Column names don't matter; values are
 * normalised (numbers to 2 decimals, dates to ISO, NULL kept distinct); rows are compared as a multiset unless the
 * question says order matters.
 */
export type ResultSet = { fields: { name: string }[]; rows: Record<string, unknown>[] };
export type SqlGrade = { ok: boolean; reason?: string };

export function normValue(v: unknown): string {
  if (v === null || v === undefined) return "∅NULL";
  if (v instanceof Date) {
    const iso = v.toISOString();
    return iso.endsWith("T00:00:00.000Z") ? iso.slice(0, 10) : iso.replace(/\.000Z$/, "Z");
  }
  if (typeof v === "number" || typeof v === "bigint") return Number(v).toFixed(2);
  if (typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v.trim())) return Number(v).toFixed(2);
  if (typeof v === "boolean") return v ? "true" : "false";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

/** Rows as arrays in column order (PGlite returns objects keyed by column name; duplicate names collapse, so use the field order). */
export function toMatrix(rs: ResultSet): string[][] {
  return rs.rows.map((r) => rs.fields.map((f, i) => normValue(Array.isArray(r) ? (r as unknown[])[i] : r[f.name])));
}

export function compareResults(user: ResultSet, ref: ResultSet, ordered: boolean): SqlGrade {
  if (user.fields.length !== ref.fields.length) return { ok: false, reason: `Expected ${ref.fields.length} column(s), got ${user.fields.length}.` };
  const a = toMatrix(user), b = toMatrix(ref);
  if (a.length !== b.length) return { ok: false, reason: `Expected ${b.length} row(s), got ${a.length}.` };
  const key = (r: string[]) => JSON.stringify(r);
  const ka = a.map(key), kb = b.map(key);
  if (ordered) return ka.every((k, i) => k === kb[i]) ? { ok: true } : { ok: false, reason: "Same rows but in the wrong order, or different values." };
  const sa = [...ka].sort(), sb = [...kb].sort();
  return sa.every((k, i) => k === sb[i]) ? { ok: true } : { ok: false, reason: "The rows don't match the expected result." };
}
