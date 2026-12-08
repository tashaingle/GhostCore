import {describe, expect, it} from "vitest";
import {createMcpHandler} from "mcp-handler";
import {MCP_SERVER_OPTIONS, registerMetricMageTools} from "@/lib/mcp/server";

const VERSION = "2026-07-28";

function listenRequest() {
  const request = new Request("https://www.metricmage.co.uk/api/mcp", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      "mcp-protocol-version": VERSION,
      "mcp-method": "subscriptions/listen",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 7,
      method: "subscriptions/listen",
      params: {
        notifications: {toolsListChanged: true},
        _meta: {
          "io.modelcontextprotocol/protocolVersion": VERSION,
          "io.modelcontextprotocol/clientCapabilities": {},
          "io.modelcontextprotocol/clientInfo": {name: "test", version: "1"},
        },
      },
    }),
  });
  return Object.assign(request, {auth: {token: "t", clientId: "claude", scopes: [], extra: {userId: "u"}}});
}

describe("Claude connector change notifications", () => {
  // Vercel cuts a stream held open past maxDuration and logs it as a timeout error.
  it("closes a subscriptions/listen stream at once instead of holding it open", async () => {
    const handler = createMcpHandler(registerMetricMageTools, MCP_SERVER_OPTIONS);
    const response = await handler(listenRequest());
    const text = await Promise.race([
      response.text(),
      new Promise<string>((_, reject) => setTimeout(() => reject(new Error("stream still open")), 2000)),
    ]);
    expect(response.status).toBe(200);
    expect(text).toContain('"resultType":"complete"');
  });
});
