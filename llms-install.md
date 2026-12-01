# Installing the Membase MCP server

Membase is a hosted MCP server. There is nothing to clone, build or run: add one remote server
entry to the client's MCP configuration.

- URL: `https://api.app.membase.com/mcp-http`
- Transport: Streamable HTTP (in Cline, `"type": "streamableHttp"`)

## Cline

Add this to `cline_mcp_settings.json` (MCP Servers › Configure › Configure MCP Servers):

```json
{
  "mcpServers": {
    "membase": {
      "type": "streamableHttp",
      "url": "https://api.app.membase.com/mcp-http"
    }
  }
}
```

On first use Cline opens Membase's sign-in and consent page in the browser. The user signs in,
chooses the access level (Read & write by default; Read only if Cline asked only to read), the
Memories Cline may use and whether it reads their profile, and approves. The user can change
any of this later on Cline's page under Connect in the Membase app.

To use a key the user created instead of signing in, ask the user for a developer key. They
create one in the Membase app (https://app.membase.com) under Connect › Developer keys › Create
key; it starts with `mbk_`. Add it as a header:

```json
{
  "mcpServers": {
    "membase": {
      "type": "streamableHttp",
      "url": "https://api.app.membase.com/mcp-http",
      "headers": { "Authorization": "Bearer mbk_..." }
    }
  }
}
```

Never write the key into a file that is committed.

## Check it works

Call the `get_capabilities` tool: it lists the Memories this connection may use and what it
may do. An empty list of memories means none is switched on for this connection yet; the user
switches one on in the Membase app under Connect.

Do not install the Python or npm package for this: `membase-ai` and `@membaseai/membase`
are SDKs for writing code against Membase, not the MCP server.
