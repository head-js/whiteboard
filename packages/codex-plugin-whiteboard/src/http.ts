import { name, version } from "../package.json";

type ToolResult<T> = {
  isError?: boolean;
  content?: { text?: string }[];
  structuredContent?: T;
};

export async function post<T>(
  endpoint: string,
  tool: string,
  args: Record<string, unknown> = {},
): Promise<T> {
  const signal = AbortSignal.timeout(15000);
  const headers = new Headers({
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
  });

  async function send(method: string, params: object, id?: number) {
    const response = await fetch(endpoint, {
      method: "POST",
      headers,
      signal,
      credentials: "omit",
      redirect: "error",
      body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
    });
    if (!response.ok) throw new Error(method + " HTTP " + response.status);
    return response;
  }

  async function request<R>(method: string, params: object, id: number): Promise<R> {
    const response = await send(method, params, id);
    const session = response.headers.get("Mcp-Session-Id");
    if (session) headers.set("Mcp-Session-Id", session);
    const message: {
      jsonrpc: string;
      id: number;
      result: R;
      error?: { message: string };
    } = await response.json();
    if (message.jsonrpc !== "2.0" || message.id !== id) throw new Error("MCP 响应不匹配");
    if (message.error) throw new Error(message.error.message);
    return message.result;
  }

  try {
    const init = await request<{ protocolVersion: string }>("initialize", {
      protocolVersion: "2025-06-18",
      capabilities: {},
      clientInfo: { name, version },
    }, 1);
    headers.set("MCP-Protocol-Version", init.protocolVersion);
    await send("notifications/initialized", {});
    const result = await request<ToolResult<T>>("tools/call", { name: tool, arguments: args }, 2);
    if (result.isError) throw new Error(result.content?.[0]?.text || "MCP 工具调用失败");
    if (result.structuredContent == null) throw new Error("MCP 响应缺少结构化数据");
    return result.structuredContent;
  } catch (error) {
    if (signal.aborted) throw new Error("MCP 请求超时");
    if (error instanceof TypeError) {
      throw new Error("无法连接 MCP 服务，请检查服务状态、本机网络权限和跨域配置");
    }
    throw error;
  } finally {
    if (headers.has("Mcp-Session-Id")) {
      fetch(endpoint, {
        method: "DELETE", headers, credentials: "omit", redirect: "error",
        signal: AbortSignal.timeout(3000),
      }).catch(error => console.warn("关闭 MCP 会话失败", error));
    }
  }
}
