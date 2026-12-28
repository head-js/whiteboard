import { useCallback, useEffect, useRef, useState } from "react";
import { connectDesktop, type ReloadResult } from "./desktop";
import { getNodes, type WhiteboardNode } from "./service";

const embedded = window.parent !== window;

export default function App() {
  const [ready, setReady] = useState(!embedded);
  const [nodes, setNodes] = useState<WhiteboardNode[]>([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const pending = useRef(false);

  const loadNodes = useCallback(async () => {
    if (pending.current) throw new Error("正在读取节点，请稍后重试");
    pending.current = true;
    setLoading(true);
    setStatus("正在读取节点…");
    try {
      const result = await getNodes();
      setStatus(result.length ? "" : "暂无节点");
      return result;
    } catch (error) {
      setStatus("刷新失败：" + (error instanceof Error ? error.message : String(error)));
      throw error;
    } finally {
      pending.current = false;
      setLoading(false);
    }
  }, []);

  async function onRefreshClick() {
    try {
      setNodes(await loadNodes());
    } catch (error) {
      console.error(error);
    }
  }

  useEffect(() => {
    if (!embedded) return;

    async function reload(): Promise<ReloadResult> {
      const nodes = await loadNodes();
      setNodes(nodes);
      return { nodes, edges: [] };
    }

    return connectDesktop({
      onReady: () => setReady(true),
      onError: setStatus,
      reload,
    });
  }, [loadNodes]);

  return (
    <main className="px-5 text-sm">
      <header className="flex items-center gap-3 py-4">
        <strong>Whiteboard</strong>
        <button
          id="refresh"
          className="btn btn-sm h-9 rounded-lg border-[#d5dbe3] bg-white px-4 font-normal"
          type="button"
          disabled={!ready || loading}
          onClick={onRefreshClick}
        >
          刷新
        </button>
      </header>
      <p role="status">{status}</p>
      <ul id="nodes" className="list-disc pl-5 leading-[1.8]">
        {nodes.map(node => <li key={node.Id}>{node.Id} · {node.Title}</li>)}
      </ul>
    </main>
  );
}
