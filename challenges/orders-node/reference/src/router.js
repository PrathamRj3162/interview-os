// Tiny Express-shaped router (zero dependencies so it runs in a browser Worker or on Judge0).
class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }

function createRouter() {
  const routes = [];
  const add = (method) => (pattern, handler) => {
    const keys = []; const re = new RegExp("^" + pattern.replace(/:(\w+)/g, (_, k) => (keys.push(k), "([^/]+)")) + "$");
    routes.push({ method, re, keys, handler });
  };
  return {
    get: add("GET"), post: add("POST"), patch: add("PATCH"), delete: add("DELETE"),
    handle(method, url, { body, headers = {} } = {}) {
      const [path, qs = ""] = url.split("?");
      const query = Object.fromEntries(new URLSearchParams(qs));
      for (const r of routes) {
        const m = r.method === method && path.match(r.re);
        if (!m) continue;
        const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
        try {
          const res = r.handler({ params, query, body, headers: lower(headers) });
          return { status: res.status ?? 200, body: res.body ?? null };
        } catch (e) {
          if (e instanceof HttpError) return { status: e.status, body: { error: e.message } };
          return { status: 500, body: { error: "internal error" } };
        }
      }
      return { status: 404, body: { error: "route not found" } };
    },
  };
}
const lower = (h) => Object.fromEntries(Object.entries(h).map(([k, v]) => [k.toLowerCase(), v]));
module.exports = { createRouter, HttpError };
