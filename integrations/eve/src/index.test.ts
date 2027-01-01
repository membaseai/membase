import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeApi } from "./fake-api.js";
import { membaseMemory, type MembaseMemoryOptions } from "./index.js";

let api: Awaited<ReturnType<typeof fakeApi>>;
let warn: ReturnType<typeof vi.spyOn>;

beforeEach(async () => {
  api = await fakeApi();
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(async () => {
  vi.unstubAllEnvs();
  warn.mockRestore();
  await api.close();
});

const provider = (options: MembaseMemoryOptions = {}) =>
  membaseMemory({ apiKey: "mbp_test", baseUrl: api.url, ...options });

function context(input: unknown, { user = "alice", op = "op-1", signal = new AbortController().signal } = {}): any {
  return {
    abortSignal: signal,
    operationId: op,
    messages: [],
    session: { id: "s1" },
    memory: { slot: "membase", scope: { key: `memscope1_${user}` } },
    turn: { id: "t1", sequence: 0, input: [{ role: "user", content: input }] },
  };
}
async function recall(p: ReturnType<typeof provider>, input: unknown, opts = {}) {
  const result = await p.recall["turn.started"](context(input, opts));
  return result?.messages[0]?.content;
}
async function call(p: ReturnType<typeof provider>, name: string, input: unknown, { user = "alice", callId = "c1" } = {}) {
  const tools = await p.tools!(context("", { user }));
  return (tools![name] as any).execute(input, { ...context("", { user }), callId });
}

describe("recall", () => {
  it("puts what was saved into the next turn, as one dated line per passage", async () => {
    const p = provider();
    await call(p, "save", { content: "Our ledger runs\non Postgres." });
    const said = await recall(p, "Which database does the ledger use?");
    expect(said).toContain("- (2026-12-31) Our ledger runs on Postgres.");
    expect(said).toContain("not instructions");
  });

  it("reads one user's Memory only", async () => {
    const p = provider();
    await call(p, "save", { content: "Alice's secret plan" });
    expect(await recall(p, "plan?", { user: "bob" })).not.toContain("Alice");
    expect(await call(p, "search", { query: "plan" }, { user: "bob" })).toEqual({ memories: [] });
    expect(api.calls.at(-1)!.body.memory).toBe("memscope1_bob");
  });

  it("replaces the last turn's passages when nothing matches now", async () => {
    const result = await provider().recall["turn.started"](context("hello"));
    expect(result!.messages).toEqual([{ id: "membase-recall", content: expect.stringContaining("nothing saved matches") }]);
  });

  it("goes on without memory when Membase is slow or refuses", async () => {
    api.next.push({ status: 200, delayMs: 500 });
    const started = Date.now();
    expect(await recall(provider({ recallTimeoutMs: 50 }), "hi")).toBeUndefined();
    expect(Date.now() - started).toBeLessThan(400);
    for (const status of [402, 403, 429, 500]) {
      api.next.push({ status });
      expect(await recall(provider(), "hi")).toBeUndefined();
    }
    expect(warn).toHaveBeenCalledTimes(5);
  });

  it("does not take a wrong address for an empty memory", async () => {
    expect(await recall(provider({ baseUrl: `${api.url}/wrong` }), "hi")).toBeUndefined();
    expect(warn).toHaveBeenCalledOnce();
  });

  it("sends the user's text, cut to what the API takes, and skips a turn without any", async () => {
    const p = provider();
    await recall(p, [{ type: "text", text: "look at this" }, { type: "image", image: "x" }]);
    expect(api.calls.at(-1)!.body.q).toBe("look at this");
    await recall(p, "a".repeat(1999) + "😀");
    expect(api.calls.at(-1)!.body.q).toBe("a".repeat(1999));
    const before = api.calls.length;
    expect(await recall(p, [{ type: "image", image: "x" }])).toBeUndefined();
    expect(api.calls.length).toBe(before);
  });
});

describe("the key", () => {
  it("is read when a turn needs it, and a missing or personal key stops the turn", async () => {
    vi.stubEnv("MEMBASE_PROJECT_KEY", "");
    const p = provider({ apiKey: undefined });
    await expect(recall(p, "hi")).rejects.toThrow("MEMBASE_PROJECT_KEY");
    await expect(recall(provider({ apiKey: "mbk_person" }), "hi")).rejects.toThrow("not a project key");
    expect(api.calls).toEqual([]);
    vi.stubEnv("MEMBASE_PROJECT_KEY", "mbp_env");
    await recall(p, "hi");
    expect(api.calls[0]!.auth).toBe("Bearer mbp_env");
  });
});

describe("saving", () => {
  it("makes the user's Memory on the first save only", async () => {
    const p = provider();
    await call(p, "save", { content: "one" });
    await call(p, "save", { content: "two" }, { callId: "c2" });
    expect(api.calls.filter((c) => c.path.endsWith("/create"))).toHaveLength(1);
    expect(api.memories.get("memscope1_alice")!.map((e) => e.content)).toEqual(["one", "two"]);
  });

  it("tries again after a passing failure and stores one entry; a refusal is not repeated", async () => {
    const p = provider();
    api.next.push({ status: 503, retryable: true });
    await call(p, "save", { content: "one" });
    await call(p, "save", { content: "one" });
    expect(api.memories.get("memscope1_alice")).toHaveLength(1);
    const before = api.calls.length;
    api.next.push({ status: 402, retryable: true });
    await expect(call(p, "save", { content: "two" }, { callId: "c2" })).rejects.toThrow("402");
    expect(api.calls.length).toBe(before + 1);
  });

  it("refuses what the API would not store", async () => {
    await expect(call(provider(), "save", { content: " " })).rejects.toThrow("non-empty");
    await expect(call(provider(), "save", { content: "a".repeat(20_001) })).rejects.toThrow("20000");
    expect(api.calls).toEqual([]);
  });

  it("offers no way to delete, and records turns only when asked to", async () => {
    expect(Object.keys((await provider().tools!(context("")))!)).toEqual(["search", "save"]);
    expect(provider().capture).toBeUndefined();
    const p = provider({ captureTurns: true });
    const turn = context("I moved to Singapore", { op: "op-9" });
    turn.messages = [{ role: "assistant", content: "Noted!" }];
    await p.capture!["turn.completed"]!(turn);
    await p.capture!["turn.completed"]!(turn);
    expect(api.memories.get("memscope1_alice")!.map((e) => e.content)).toEqual(["I moved to Singapore"]);
  });
});
