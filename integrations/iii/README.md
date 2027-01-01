# Membase

Long-term memory for iii agents, kept in [Membase](https://membase.com). What an agent saves here is
also there in the other apps you connect to the same Memory, such as Claude, ChatGPT and Cursor.

| Function | What it does |
|---|---|
| `membase::search` | Finds what was saved about a question or topic. |
| `membase::save` | Saves one fact or note. |
| Recall | With the [`harness`](https://iii.dev/registry/workers/harness) worker, what is relevant to your message is added before each turn. |

There is no delete function. Remove memories in the Membase app.

## Set up

Needs iii 0.28 or later.

1. In the [Membase app](https://app.membase.com), open **Connect › Developer keys** and create a
   **Read & write** key for the Memory the agent should use.
2. Add the worker:

   ```bash
   iii call compose::add worker=@membaseai/membase
   ```

3. Put the key in a file next to `worker-compose.yaml`, such as `membase.env`, and do not commit it:

   ```bash
   MEMBASE_API_KEY=mbk_...
   ```

   Name that file in the worker's container in `worker-compose.yaml`:

   ```yaml
   containers:
     membase:
       env_file: [./membase.env]
   ```

4. Restart the whole project, which is what makes iii read the change:

   ```bash
   iii call compose::restart
   ```

Then try it:

```bash
iii call membase::save content="Our ledger runs on Postgres."
iii call membase::search query="What does the ledger run on?"
```

A new entry can take a moment to appear in search.

Recall needs no permission. For the agent to call the two functions itself, its policy must allow them. An
agent profile may call every function unless you limited it; a bare `harness::send` may call none, so pass
`"options": {"functions": {"allow": ["membase::search", "membase::save"]}}`.

## Whose memory it is

One worker uses one Memory, and everyone who talks to its agents shares it. That suits your own agents
or one team's. Do not use one worker for an app whose users must not see each other's memories.

## Settings

| Variable | Default | |
|---|---|---|
| `MEMBASE_API_KEY` | | A developer key (`mbk_…`) or a project key (`mbp_…`). Required. |
| `MEMBASE_MEMORY` | | With a project key only, and required with one: the id of the memory to use. The first save makes it. |
| `MEMBASE_RECALL_LIMIT` | `8` | Passages added before a turn, up to 50. `0` turns recall off. |
| `MEMBASE_RECALL_TIMEOUT_MS` | `8000` | How long recall may hold up a turn. |

## What it sends, and what happens on errors

- Before each turn your message (its first 2,000 characters) is sent to Membase as the search query.
  The agent's replies are not sent, and nothing is saved unless `membase::save` is called.
- Each turn makes one search. Searches and saves count toward your Membase plan or balance.
- When Membase cannot be reached, or the key is wrong, the turn goes on without memory and the worker logs why.
- Inputs and results are kept out of the worker's own traces.

## Develop

```bash
npm ci --workspaces=false
npm test
npm run build   # membase.tar.gz, the archive `registry publish` takes
```
