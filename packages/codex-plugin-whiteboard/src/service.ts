import { post } from "./http";

export interface WhiteboardNode {
  Id: string;
  Title: string;
  Workspace: string;
  Description: Record<string, string[] | null>;
  Progress: string;
  Session: string;
  Type: string | null;
}

const endpoint = document.querySelector<HTMLMetaElement>('meta[name="whiteboard-mcp-url"]')!.content;

export async function getNodes(): Promise<WhiteboardNode[]> {
  const { visit_nodes } = await post<{ visit_nodes: WhiteboardNode[] | null }>(
    endpoint,
    "whiteboard_list_visit_nodes",
  );
  return visit_nodes ?? [];
}
