import { name, version } from "../package.json";
import type { Board, ReloadArgs } from "./types";

type DesktopCallbacks = {
  onReady: () => void;
  onError: (message: string) => void;
  reload: (args: ReloadArgs) => Promise<Board>;
};

type HostInfo = {
  hostContext?: { displayMode?: string };
};

const inputSchema = {
  type: "object",
  properties: {
    highlight: { type: "string", minLength: 1, description: "当前 Thread 所属 Project 的 label 原值" },
  },
  required: ["highlight"],
  additionalProperties: false,
} as const;

function send(message: { id?: string; method: string; params: object }) {
  window.parent.postMessage({ jsonrpc: "2.0", ...message }, "*");
}

function request<T>(method: string, params: object, signal?: AbortSignal): Promise<T> {
  const id = crypto.randomUUID();
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      cleanup();
      reject(new Error(`${method} 响应超时`));
    }, 10000);
    function cleanup() {
      clearTimeout(timer);
      window.removeEventListener("message", receive);
      signal?.removeEventListener("abort", cancel);
    }
    function cancel() {
      cleanup();
      reject(signal?.reason);
    }
    function receive(event: MessageEvent) {
      const response = event.data;
      if (event.source !== window.parent || response?.jsonrpc !== "2.0" ||
          response.id !== id || response.method) return;
      cleanup();
      if (response.error || response.result?.isError || !("result" in response)) {
        reject(new Error(response.error?.message ?? `宿主未接受 ${method}`));
      } else {
        resolve(response.result);
      }
    }
    if (signal?.aborted) return cancel();
    signal?.addEventListener("abort", cancel, { once: true });
    window.addEventListener("message", receive);
    send({ id, method, params });
  });
}

export async function fillDraft(text: string) {
  await request("ui/message", {
    role: "user",
    content: [{ type: "text", text }],
    _meta: { "openai/message": { target: "active", send: false } },
  });
}

export function connectDesktop({ onReady, onError, reload }: DesktopCallbacks) {
  const controller = new AbortController();
  const { signal } = controller;

  async function initialize() {
    const host = await request<HostInfo>("ui/initialize", {
      appInfo: { name, version },
      appCapabilities: { availableDisplayModes: ["fullscreen"] },
      protocolVersion: "2026-01-26",
    }, signal);
    if (signal.aborted) return;
    send({ method: "ui/notifications/initialized", params: {} });
    if (host.hostContext?.displayMode !== "fullscreen") {
      send({ id: "whiteboard-fullscreen", method: "ui/request-display-mode", params: { mode: "fullscreen" } });
    }
    await document.modelContext.registerTool({
      name: "reload",
      description: "读取最新节点和边，整体重绘当前白板并返回 { nodes, edges }。highlight 必须原样传入当前 Project 的 label，区分大小写。",
      inputSchema,
      execute: reload,
    }, { signal });
    if (!signal.aborted) onReady();
  }

  initialize().catch(error => {
    if (!signal.aborted) onError("白板初始化失败：" + error.message);
  });
  return () => controller.abort();
}
