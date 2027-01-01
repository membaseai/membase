# Membase integrations

Membase memory for agent frameworks. Each folder is one self-contained integration with its own
package, tests and README.

| Folder | Framework | Package | Install |
|---|---|---|---|
| [`agent-framework/`](agent-framework) | Microsoft Agent Framework (Python) | `agent-framework-membase` on PyPI | `pip install agent-framework-membase` |
| [`ai-sdk/`](ai-sdk) | Vercel AI SDK (TypeScript) | `@membaseai/vercel-ai-sdk` on npm | `npm install @membaseai/vercel-ai-sdk` |
| [`chatgpt/`](chatgpt) | ChatGPT (read-only, OAuth) | Agent Plugins package | Upload the ZIP at platform.openai.com/plugins (see its README) |
| [`dify/`](dify) | Dify | Dify plugin `unibase/membase` | Dify › Plugins › Marketplace, search Membase (once listed) |
| [`eve/`](eve) | eve (TypeScript) | `@membaseai/eve` on npm (once published) | `npm install @membaseai/eve` |
| [`google-adk/`](google-adk) | Google ADK (Python) | `membase-google-adk` on PyPI | `pip install membase-google-adk` |
| [`haystack/`](haystack) | Haystack (Python) | `membase-haystack` on PyPI | `pip install membase-haystack` |
| [`hermes/`](hermes) | Hermes Agent | Hermes plugin `membase-ai` | `hermes plugins install membaseai/membase/integrations/hermes` |
| [`iii/`](iii) | iii (any agent on the iii engine) | worker `@membaseai/membase` on the iii registry (once published) | `iii call compose::add worker=@membaseai/membase` |
| [`langchain/`](langchain) | LangChain / LangGraph (Python) | `langchain-membase` on PyPI | `pip install langchain-membase` |
| [`openclaw/`](openclaw) | OpenClaw | `@membaseai/openclaw` on [ClawHub](https://clawhub.ai/membaseai/plugins/openclaw) | `openclaw plugins install clawhub:@membaseai/openclaw` |
| [`strands/`](strands) | Strands Agents (Python) | `membase-strands` on PyPI | `pip install membase-strands` |

## What every integration does the same way

- Uses the official Membase SDK (`membase-ai` / `@membaseai/membase`); a key comes from
  **Connect › Developer keys** in the Membase app.
- **One key is one person's memory.** Where the framework passes a user id, a `client_for`
  hook gives each person their own key (or their own local directory); otherwise the
  integration suits a personal agent, and its README says so. `eve/` is the exception: it takes a
  **project key**, and every user has a Memory of their own in that project.
- Automatic recall before a turn waits at most 8 seconds by default and then continues without
  memory, because the first search after a quiet spell takes longer.
- Saving is a tool the model calls when the user asks. Automatic capture is off by default and,
  when turned on, saves only the user's own words. There is no delete tool.
- Every passage names the Memory it came from.

MIT licensed.
