import { useCallback, useEffect, useRef, useState } from "react";
import { version } from "../package.json";
import { connectDesktop, fillDraft } from "./desktop";
import { getBoard } from "./service";
import type { Canvas, ReloadArgs } from "./types";
import { FillDraftContext } from "./VisitNode";
import { Whiteboard } from "./Whiteboard";
import { deriveBoard } from "./whiteboardLayout";

type View = Canvas & { highlight: string; revision: number };

export default function App() {
  const [view, setView] = useState<View | null>(null);
  const [status, setStatus] = useState("正在连接 Codex Desktop…");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const pending = useRef(false);

  const reload = useCallback(async ({ highlight }: ReloadArgs) => {
    if (typeof highlight !== "string" || !highlight.trim()) throw new Error("缺少当前 Project 名称 highlight");
    if (pending.current) throw new Error("白板正在刷新，请稍后重试");
    pending.current = true;
    setLoading(true);
    setError("");
    setStatus("正在加载白板…");
    try {
      const board = await getBoard();
      const canvas = deriveBoard(board, highlight);
      setView(current => ({ ...canvas, highlight, revision: (current?.revision ?? 0) + 1 }));
      setStatus(canvas.nodes.length ? "" : "暂无节点");
      return board;
    } catch (error) {
      setStatus("");
      setError("刷新失败：" + (error instanceof Error ? error.message : String(error)));
      throw error;
    } finally {
      pending.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => connectDesktop({
    onReady: () => setStatus("等待 Agent 加载白板…"),
    onError: message => { setStatus(""); setError(message); },
    reload,
  }), [reload]);

  function appendCard(text: string) {
    setError("");
    fillDraft(text).catch(error => setError("填入草稿失败：" + error.message));
  }

  return (
    <main className="relative h-dvh w-full overflow-hidden text-sm" aria-busy={loading}>
      <header className="absolute left-4 top-4 z-10 flex max-w-[calc(100%-7rem)] items-center gap-3 rounded-xl border border-slate-200 bg-white py-1 pl-4 pr-1 shadow-sm">
        <strong className="truncate font-semibold" title={`Whiteboard ${version}`}>Whiteboard</strong>
        <button
          id="refresh"
          className="btn btn-ghost btn-sm font-normal"
          type="button"
          disabled={!view || loading}
          onClick={() => view && reload({ highlight: view.highlight }).catch(console.error)}
        >
          {loading ? "刷新中…" : "刷新"}
        </button>
      </header>
      {(error || status) && (
        <p role={error ? "alert" : "status"} className={`absolute left-1/2 z-10 w-max max-w-[90%] -translate-x-1/2 rounded-lg bg-white px-4 py-2 shadow-sm
          ${view?.nodes.length ? "top-20" : "top-1/2"} ${error ? "text-red-700" : "text-slate-600"}`}>
          {error || status}
        </p>
      )}
      {view && view.nodes.length > 0 && (
        <FillDraftContext.Provider value={appendCard}>
          <Whiteboard key={view.revision} nodes={view.nodes} edges={view.edges} />
        </FillDraftContext.Provider>
      )}
    </main>
  );
}
