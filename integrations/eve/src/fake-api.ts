/** A project's memory API for the tests: the same routes, fields and refusals, in memory. */
import { createServer } from "node:http";

export interface Call {
  path: string;
  body: Record<string, any>;
  auth: string;
}

export async function fakeApi() {
  const memories = new Map<string, { content: string; key: string }[]>();
  const calls: Call[] = [];
  /** Answers to give before the real one, first in first out. */
  const next: { status: number; retryable?: boolean; delayMs?: number }[] = [];
  const server = createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const body = JSON.parse(raw || "{}");
    const path = req.url ?? "";
    calls.push({ path, body, auth: req.headers.authorization ?? "" });
    const answer = (status: number, value: unknown) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(value));
    };
    const refuse = (status: number, message: string, details = {}, retryable = false) =>
      answer(status, { error: { code: "x", message, details, retryable } });
    const forced = next.shift();
    if (forced?.delayMs) await new Promise((r) => setTimeout(r, forced.delayMs));
    if (forced && forced.status !== 200) return refuse(forced.status, "forced", {}, forced.retryable ?? false);
    if (path === "/v1/project/memories/create") {
      const created = !memories.has(body.id);
      if (created) memories.set(body.id, []);
      return answer(200, { id: body.id, created });
    }
    if (path !== "/v1/search" && path !== "/v1/memories/add") return refuse(404, "no such route");
    const entries = memories.get(body.memory);
    if (!entries) return refuse(404, "no memory has the key", { memory: body.memory });
    if (path === "/v1/memories/add") {
      const same = entries.find((e) => e.key === body.idempotency_key);
      if (same && same.content !== body.content) return refuse(409, "idempotency key used with other text");
      if (!same) entries.push({ content: body.content, key: body.idempotency_key });
      return answer(200, { id: "ent_1", memory: body.memory, status: "stored" });
    }
    if ("mode" in body || body.q.length > 2000) return refuse(422, "bad search");
    const items = entries.slice(-body.limit).map((e) => ({ content: e.content, occurred_at: "2026-12-31T08:00:00Z" }));
    answer(200, { items, partial: [] });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  return { url, memories, calls, next, close: () => new Promise((r) => server.close(r)) };
}
