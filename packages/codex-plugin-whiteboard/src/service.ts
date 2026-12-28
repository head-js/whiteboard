import { post } from "./http";
import type { Board, WhiteboardEdge, WhiteboardNode } from "./types";

const endpoint = document.querySelector<HTMLMetaElement>('meta[name="whiteboard-mcp-url"]')!.content;

async function getNodes() {
  const { visit_nodes } = await post<{ visit_nodes: WhiteboardNode[] | null }>(
    endpoint,
    "whiteboard_list_visit_nodes",
  );
  if (visit_nodes === null) return [];
  if (!Array.isArray(visit_nodes)) throw new Error("缺少 visit_nodes 数组");
  return visit_nodes;
}

async function getEdges() {
  const { visit_edges } = await post<{ visit_edges: WhiteboardEdge[] | null }>(
    endpoint,
    "whiteboard_list_visit_edges",
  );
  if (visit_edges === null) return [];
  if (!Array.isArray(visit_edges)) throw new Error("缺少 visit_edges 数组");
  return visit_edges;
}

export async function getBoard(): Promise<Board> {
  const [nodes, edges] = await Promise.all([getNodes(), getEdges()]);
  return { nodes, edges };
}
