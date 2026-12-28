import { Handle, Position, type NodeProps } from "@xyflow/react";
import { createContext, useContext } from "react";
import { fillDraft } from "./desktop";
import type { VisitNode as Visit } from "./types";

export const FillDraftContext = createContext<(text: string) => void>(fillDraft);

const cardBackground = {
  Task: "bg-white",
  Vision: "bg-[#fffcc8]",
  Wish: "bg-[#d8ffd8]",
};

export function VisitNode({ data, selected }: NodeProps<Visit>) {
  const appendCard = useContext(FillDraftContext);
  const accented = data.highlight || selected;
  return (
    <article
      className={`flex w-[360px] flex-col gap-2 rounded-xl border px-3 pb-3 pt-4 text-slate-800 shadow-sm
        ${cardBackground[data.kind]}
        ${accented ? "border-blue-600 ring-1 ring-blue-600" : "border-slate-300 hover:border-slate-400"}`}
    >
      <header className="relative -mx-3 pl-[18px] pr-3">
        <Handle type="target" position={Position.Left} isConnectable={false} className="invisible" />
        <strong className="block text-base font-semibold leading-5 [overflow-wrap:anywhere]">{data.title}</strong>
        <Handle type="source" position={Position.Right} isConnectable={false} className="invisible" />
      </header>
      <div className={`ml-1.5 mt-1 w-56 border-t ${accented ? "border-blue-600" : "border-slate-200"}`} />
      <ul className="nowheel nopan mt-1 flex max-h-44 list-disc flex-col gap-2 overflow-y-auto overscroll-contain pl-5 text-sm leading-[22px] text-slate-600 [overflow-wrap:anywhere] [scrollbar-gutter:stable]">
        {data.body.map((line, index) => <li key={index}>{line}</li>)}
      </ul>
      <footer className="flex items-center justify-between gap-2 border-t border-slate-200 px-1.5 pt-1.5 text-xs text-slate-500">
        <span className="shrink-0">{data.kind} · {data.progress}</span>
        <button
          type="button"
          className="nodrag nopan truncate rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-600 hover:bg-blue-50 hover:text-blue-700"
          title="将本卡片的描述填入对话框（不发送）"
          onClick={() => appendCard([data.title, ...data.body.map(line => `- ${line}`)].join("\n"))}
        >
          {data.workspace}
        </button>
      </footer>
    </article>
  );
}
