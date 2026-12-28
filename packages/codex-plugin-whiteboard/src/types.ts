import type { Edge, Node } from "@xyflow/react";

export interface WhiteboardNode {
  Id: string;
  Title: string;
  Workspace: string;
  Description: Record<string, string[] | null>;
  Progress: string;
  Session: string;
  Type: "Task" | "Vision" | "Wish";
}

export interface WhiteboardEdge {
  Source: string;
  Target: string;
}

export type Board = { nodes: WhiteboardNode[]; edges: WhiteboardEdge[] };
export type ReloadArgs = { highlight: string };

export type VisitNode = Node<{
  title: string;
  workspace: string;
  kind: WhiteboardNode["Type"];
  body: string[];
  progress: string;
  highlight: boolean;
}, "visit">;

export type Canvas = { nodes: VisitNode[]; edges: Edge[] };
