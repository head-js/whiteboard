import { Graph, graphlib, layout } from "@dagrejs/dagre";
import type { Board, Canvas, VisitNode, WhiteboardNode } from "./types";

const NODE_WIDTH = 360;
const TWIG_GAP = 120;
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
    || (Type !== "Task" && Type !== "Vision" && Type !== "Wish")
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

function layoutTwig(ids: string[], graph: Graph, byId: Map<string, VisitNode>, offsetY: number) {
  const twig = new Graph().setGraph({ rankdir: "LR", ranksep: 120, nodesep: 64 });
  const nodes = ids.map(id => byId.get(id)!);
  for (const node of nodes) {
    twig.setNode(node.id, { width: NODE_WIDTH, height: estimatedHeight(node) });
  }
  for (const id of ids) {
    for (const target of graph.successors(id)!.sort()) twig.setEdge(id, target, {});
  }
  layout(twig);

  // Dagre uses centers. Normalize the actual card bounds before stacking twigs.
  let left = Infinity;
  let top = Infinity;
  let bottom = -Infinity;
  for (const node of nodes) {
    const { x, y, width, height } = twig.node(node.id);
    node.position = { x: x - width / 2, y: y - height / 2 };
    left = Math.min(left, node.position.x);
    top = Math.min(top, node.position.y);
    bottom = Math.max(bottom, node.position.y + height);
  }
  for (const { position } of nodes) {
    position.x -= left;
    position.y += offsetY - top;
  }
  // The initial viewport focuses the first node.
  nodes.sort((a, b) => a.position.x - b.position.x || a.position.y - b.position.y);
  return { nodes, height: bottom - top };
}

export function deriveBoard(board: Board, highlight: string): Canvas {
  const byId = new Map<string, VisitNode>();
  for (const raw of board.nodes) {
    if (byId.has(raw.Id)) throw new Error(`节点 ID 重复：${raw.Id}`);
    byId.set(raw.Id, visitNode(raw, highlight));
  }

  const graph = new Graph();
  for (const id of byId.keys()) graph.setNode(id);
  const edges = board.edges.map(({ Source: source, Target: target }) => {
    const id = `${source}->${target}`;
    if (!byId.has(source) || !byId.has(target)) throw new Error(`边端点不存在：${id}`);
    if (graph.hasEdge(source, target)) throw new Error(`边重复：${id}`);
    graph.setEdge(source, target);
    return { id, source, target };
  });

  // Each weakly connected component is one twig, ordered by its smallest ID.
  const twigs = graphlib.alg.components(graph).map(ids => ids.sort());
  twigs.sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  const nodes: VisitNode[] = [];
  let offsetY = 0;
  for (const ids of twigs) {
    const twig = layoutTwig(ids, graph, byId, offsetY);
    nodes.push(...twig.nodes);
    offsetY += twig.height + TWIG_GAP;
  }
  return { nodes, edges };
}
