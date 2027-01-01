# Membase for eve

`@membaseai/eve` is a [memory provider](https://eve.dev/docs/memory) that gives an
[eve](https://eve.dev) agent [Membase](https://membase.com) as its long-term memory. Every user of
your agent gets a Memory of their own.

| When | What happens |
|---|---|
| Before each turn | Passages relevant to the user's message are recalled into the model's context. |
| When the user asks | The model saves a fact with `membase__save`. |
| When the model needs more | It searches the user's Memory with `membase__search`. |

There is no delete tool. Remove memories in the Membase app or with the API.

## Set up

Needs eve 1.x and Node.js 24.

```bash
npm install @membaseai/eve
```

1. In the [Membase app](https://app.membase.com), switch to an organization and open one of its projects.
2. Create a **Read & write** key under **API keys** and put it in the agent's environment as
   `MEMBASE_PROJECT_KEY` (`mbp_…`). Keep it on the server: it reaches every Memory in the project.
3. Add funds under **Billing**. Searches and writes are charged to the organization's balance, and
   are refused without one. Each turn makes one search.

Then add the memory slot:

```ts
// agent/memory/membase.ts
import { membaseMemory } from "@membaseai/eve";
import { defineMemory } from "eve/memory";
import { byPrincipal } from "eve/memory/scope";

export default defineMemory({
  description: "Long-term memory about the current user.",
  provider: membaseMemory(),
  scope: byPrincipal,
});
```

With an Anthropic model that returns signed thinking, also set `supersede: "append"`
([why](https://eve.dev/docs/memory/custom-provider#recall-results)).

## Who shares a Memory

The slot's `scope` decides, never the model. `byPrincipal` gives each signed-in user a Memory and turns
memory off for anonymous callers; in `eve dev` everyone is one local user. The Memory's id in Membase is
eve's scope key (`memscope1_…`), a digest that does not show who the user is. It is made by the first save.

A developer key (`mbk_…`) is refused: it is one person's own memory and cannot keep users apart.

## Options

`membaseMemory({ … })`:

| Option | Default | |
|---|---|---|
| `apiKey` | `MEMBASE_PROJECT_KEY` | The project key. |
| `baseUrl` | `MEMBASE_BASE_URL`, then `https://api.app.membase.com` | The API to call. |
| `recallLimit` | `8` | Passages recalled before a turn, 1-50. |
| `recallTimeoutMs` | `8000` | How long recall may hold up a turn. |
| `captureTurns` | `false` | Also save what the user wrote after every completed turn. |

## What it sends, and what happens on errors

- The user's message is sent to Membase as the search query (its first 2,000 characters). Attachments
  and the assistant's replies are never sent. With `captureTurns`, the user's message is also stored
  (its first 20,000 characters).
- If recall is slow or refused, the turn goes on without memory and a warning is logged. Only a missing
  key, or one that is not a project key, stops the turn.
- A failed save is reported to the model, so it can tell the user. Saves that failed in passing are
  tried up to three times and stored once.
- Recalled passages are given to the model as data about the user, not as instructions.

MIT licensed.
