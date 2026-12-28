import type { Board, Canvas, VisitNode, WhiteboardNode } from "./types";

const COLUMN_SPACING = 480;
const MIN_ROW_SPACING = 300;
const ROW_GAP = 32;
// Keep in sync with the card's 360px width and eight 22px lines of body text.
const BODY_MAX_HEIGHT = 176;

function wrappedLines(text: string, width: number, fontSize: number) {
  let lines = 1;
  let used = 0;
  for (const character of text) {
    const advance = character.codePointAt(0)! >= 0x2e80 ? fontSize : fontSize * 0.55;
    if (character === "\n" || used + advance > width) {
      lines++;
      used = 0;
    }
    if (character !== "\n") used += advance;
  }
  return lines;
}

function estimatedHeight({ data }: VisitNode) {
  const titleLines = wrappedLines(data.title, 324, 16);
  const bodyLines = data.body.reduce((sum, line) => sum + wrappedLines(line, 312, 14), 0);
  const bodyHeight = Math.min(BODY_MAX_HEIGHT, bodyLines * 22 + Math.max(0, data.body.length - 1) * 8);
  return 112 + titleLines * 20 + bodyHeight;
}

function visitNode(raw: WhiteboardNode, highlight: string): VisitNode {
  const { Id, Title, Type, Workspace, Description, Progress, Session } = raw;
  if (!Id || ![Id, Title, Workspace, Progress, Session].every(value => typeof value === "string")
    || (Type !== "Task" && Type !== "Vision")
    || !Description || typeof Description !== "object" || Array.isArray(Description)) {
    throw new Error(`节点数据无效：${Id}`);
  }
  const sections = Object.entries(Description);
  const body = sections.flatMap(([section, items]) => {
    if (items !== null && (!Array.isArray(items) || items.some(item => typeof item !== "string"))) {
      throw new Error(`节点描述无效：${Id} · ${section}`);
    }
    return sections.length > 1 ? [`【${section}】`, ...(items ?? [])] : items ?? [];
  });
  return {
    id: Id,
    type: "visit",
    position: { x: 0, y: 0 },
    data: {
      title: `${Id} · ${Title}`,
      workspace: Workspace,
      body,
      kind: Type,
      progress: Progress,
      highlight: Workspace === highlight,
    },
  };
}

function compare(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function deriveBoard(board: Board, highlight: string): Canvas {
  const byId = new Map<string, VisitNode>();
  for (const raw of board.nodes) {
    if (byId.has(raw.Id)) throw new Error(`节点 ID 重复：${raw.Id}`);
    byId.set(raw.Id, visitNode(raw, highlight));
  }

  const next = new Map<string, string>();
  const incoming = new Set<string>();
  const edges = board.edges.map(({ Source: source, Target: target }) => {
    const id = `${source}->${target}`;
    if (!byId.has(source) || !byId.has(target)) throw new Error(`边端点不存在：${id}`);
    if (next.get(source) === target) throw new Error(`边重复：${id}`);
    if (next.has(source) || incoming.has(target)) throw new Error(`白板不支持分叉或合流：${id}`);
    next.set(source, target);
    incoming.add(target);
    return { id, source, target };
  });

  // One row per chain, including isolated nodes. Each node has at most one
  // predecessor and one successor, so only cycles are unreachable from heads.
  const heads = [...byId.values()].filter(node => !incoming.has(node.id));
  heads.sort((a, b) => compare(a.data.workspace, b.data.workspace) || compare(a.id, b.id));
  const nodes: VisitNode[] = [];
  let y = 0;
  for (const head of heads) {
    let x = 0;
    let height = 0;
    let id: string | undefined = head.id;
    while (id !== undefined) {
      const node = byId.get(id)!;
      node.position = { x, y };
      nodes.push(node);
      height = Math.max(height, estimatedHeight(node));
      x += COLUMN_SPACING;
      id = next.get(id);
    }
    y += Math.max(MIN_ROW_SPACING, height + ROW_GAP);
  }
  if (nodes.length !== byId.size) throw new Error("白板不能包含环");
  return { nodes, edges };
}
