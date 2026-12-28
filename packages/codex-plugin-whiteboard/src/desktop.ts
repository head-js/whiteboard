import type { WhiteboardNode } from "./service";

export type ReloadResult = { nodes: WhiteboardNode[]; edges: [] };

type DesktopCallbacks = {
  onReady: () => void;
  onError: (message: string) => void;
  reload: () => Promise<ReloadResult>;
};

type InitializeResponse = {
  jsonrpc: string;
  id: string;
  method?: string;
  result?: { hostContext?: { displayMode?: string } };
};

declare global {
  interface Document {
    modelContext?: {
      registerTool(tool: {
        name: string;
        description: string;
        inputSchema: { type: "object"; properties: Record<string, never>; additionalProperties: false };
        execute: DesktopCallbacks["reload"];
      }, options: { signal: AbortSignal }): void | Promise<void>;
    };
  }
}

function send(message: { id?: string; method: string; params: object }) {
  window.parent.postMessage({ jsonrpc: "2.0", ...message }, "*");
}

export function connectDesktop({ onReady, onError, reload }: DesktopCallbacks) {
  const controller = new AbortController();
  const { signal } = controller;

  async function onInitialize(event: MessageEvent<InitializeResponse>) {
    const response = event.data;
    if (event.source !== window.parent || response?.jsonrpc !== "2.0" ||
        response.id !== "whiteboard-init" || response.method) return;
    window.removeEventListener("message", onInitialize);
    if (!response.result) {
      onError("白板初始化失败");
      return;
    }

    send({ method: "ui/notifications/initialized", params: {} });
    onReady();
    if (response.result.hostContext?.displayMode !== "fullscreen") {
      send({
        id: "whiteboard-fullscreen",
        method: "ui/request-display-mode",
        params: { mode: "fullscreen" },
      });
    }

    if (!document.modelContext?.registerTool) return;
    try {
      await document.modelContext.registerTool({
        name: "reload",
        description: "重新加载当前白板并更新页面，返回完整节点列表 nodes 和暂为空数组的 edges。",
        inputSchema: { type: "object", properties: {}, additionalProperties: false },
        execute: reload,
      }, { signal });
    } catch (error) {
      console.error("白板刷新工具注册失败", error);
    }
  }

  window.addEventListener("message", onInitialize, { signal });
  send({
    id: "whiteboard-init",
    method: "ui/initialize",
    params: {
      appInfo: { name: "codex-plugin-whiteboard", version: "0.0.1" },
      appCapabilities: { availableDisplayModes: ["fullscreen"] },
      protocolVersion: "2026-01-26",
    },
  });
  return () => controller.abort();
}
