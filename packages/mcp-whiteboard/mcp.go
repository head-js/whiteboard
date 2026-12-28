// Package whiteboard registers the Whiteboard tools on a dedicated MCP server.
package whiteboard

import (
	"context"
	"encoding/json"
	"errors"

	"github.com/mark3labs/mcp-go/mcp"
	mcpsdk "github.com/mark3labs/mcp-go/server"
)

const instructions = "Whiteboard 工具仅用于处理 Whiteboard 相关问题。Description 按分区组织，每个字符串值为 Markdown。写入时，孤立的强调符号（_、*）会被转义，成对标记（如 **bold**）保留；规范化具有幂等性，重复写入不叠加转义。读取返回规范化后的 Markdown 源文本，上述规范化保留用户预期的渲染效果。自动化校验应以规范化后文本或渲染后文本为基准，不得对写入前后的源文本做字节级 diff。Title 为纯文本，不做 Markdown 转义，创建时去除首尾空白。Workspace 为工作区名称，返回所属工作区的实际名称并保留大小写。"

// Register configures the Whiteboard server before it starts serving requests.
// Pass the Vikunja base URL and the token without the Bearer prefix.
func Register(server *mcpsdk.MCPServer, vikunjaURL, token string) {
	mcpsdk.WithInstructions(instructions)(server)
	mcpsdk.WithToolCapabilities(false)(server)
	svc := &service{client: newClient(vikunjaURL, token)}

	server.AddTool(mcp.NewTool(
		"whiteboard_list_visit_nodes",
		mcp.WithDescription("仅在处理 Whiteboard 相关问题时调用。列出 Whiteboard 中的全部节点，包含所属工作区名称 Workspace。Description 各字符串值为规范化后的 Markdown 源文本；比对应以规范化后文本或渲染后文本为准，不得对写入前后的源文本做字节级 diff。"),
		mcp.WithRawInputSchema(json.RawMessage(emptyInputSchema)),
		mcp.WithOutputSchema[visitNodesOutput](),
		mcp.WithReadOnlyHintAnnotation(true),
		mcp.WithDestructiveHintAnnotation(false),
		mcp.WithIdempotentHintAnnotation(true),
	), func(ctx context.Context, _ mcp.CallToolRequest) (*mcp.CallToolResult, error) {
		items, err := svc.listVisitNodes(ctx)
		if err != nil {
			return nil, err
		}
		return mcp.NewToolResultJSON(visitNodesOutput{VisitNodes: items})
	})

	server.AddTool(mcp.NewTool(
		"whiteboard_create_visit_node",
		mcp.WithDescription("仅在处理 Whiteboard 相关问题时调用。创建节点；需要指定工作区名称、标题，并可提供 Session 与 Description。Description 各字符串值为 Markdown：写入时转义孤立的 _、*，保留成对标记（如 **bold**），处理幂等且保留预期渲染效果。返回规范化后的 Markdown 源文本；比对应以规范化后文本或渲染后文本为准，不得对写入前后的源文本做字节级 diff。Title 为纯文本，不做 Markdown 转义，创建时去除首尾空白。"),
		mcp.WithRawInputSchema(json.RawMessage(createNodeSchema)),
		mcp.WithOutputSchema[visitNode](),
		mcp.WithReadOnlyHintAnnotation(false),
		mcp.WithDestructiveHintAnnotation(false),
		mcp.WithIdempotentHintAnnotation(false),
	), func(ctx context.Context, call mcp.CallToolRequest) (*mcp.CallToolResult, error) {
		var input visitNodeCreateInput
		if err := call.BindArguments(&input); err != nil {
			return nil, errors.New("invalid visit node input")
		}
		output, err := svc.createVisitNode(ctx, input)
		if err != nil {
			return nil, err
		}
		return mcp.NewToolResultJSON(output)
	})

	server.AddTool(mcp.NewTool(
		"whiteboard_update_visit_node",
		mcp.WithDescription("仅在处理 Whiteboard 相关问题时调用。更新节点时必须提供 Type，取值为 Task、Vision 或 Wish；保持类型不变时也必须显式传入当前 Type。Progress 和 Session 可选。Progress 为 0 到 100 的整数，例如 75 表示 75%。要清空 Session，请传空字符串。"),
		mcp.WithRawInputSchema(json.RawMessage(updateNodeSchema)),
		mcp.WithOutputSchema[visitNode](),
		mcp.WithReadOnlyHintAnnotation(false),
		mcp.WithDestructiveHintAnnotation(false),
		mcp.WithIdempotentHintAnnotation(true),
	), func(ctx context.Context, call mcp.CallToolRequest) (*mcp.CallToolResult, error) {
		var input visitNodeUpdateInput
		if err := call.BindArguments(&input); err != nil {
			return nil, errors.New("invalid visit node update input")
		}
		output, err := svc.updateVisitNode(ctx, input)
		if err != nil {
			return nil, err
		}
		return mcp.NewToolResultJSON(output)
	})

	server.AddTool(mcp.NewTool(
		"whiteboard_delete_visit_node",
		mcp.WithDescription("仅在处理 Whiteboard 相关问题时调用。按节点 Id 删除 Whiteboard 节点。"),
		mcp.WithRawInputSchema(json.RawMessage(deleteNodeSchema)),
		mcp.WithOutputSchema[deleteOutput](),
		mcp.WithReadOnlyHintAnnotation(false),
		mcp.WithDestructiveHintAnnotation(true),
		mcp.WithIdempotentHintAnnotation(false),
	), func(ctx context.Context, call mcp.CallToolRequest) (*mcp.CallToolResult, error) {
		var input visitNodeDeleteInput
		if err := call.BindArguments(&input); err != nil {
			return nil, errors.New("invalid visit node Id")
		}
		if err := svc.deleteVisitNode(ctx, input.Id); err != nil {
			return nil, err
		}
		return mcp.NewToolResultJSON(deleteOutput{Deleted: true})
	})

	server.AddTool(mcp.NewTool(
		"whiteboard_list_visit_edges",
		mcp.WithDescription("仅在处理 Whiteboard 相关问题时调用。列出 Whiteboard 中的全部边。"),
		mcp.WithRawInputSchema(json.RawMessage(emptyInputSchema)),
		mcp.WithOutputSchema[visitEdgesOutput](),
		mcp.WithReadOnlyHintAnnotation(true),
		mcp.WithDestructiveHintAnnotation(false),
		mcp.WithIdempotentHintAnnotation(true),
	), func(ctx context.Context, _ mcp.CallToolRequest) (*mcp.CallToolResult, error) {
		items, err := svc.listVisitEdges(ctx)
		if err != nil {
			return nil, err
		}
		return mcp.NewToolResultJSON(visitEdgesOutput{VisitEdges: items})
	})

	server.AddTool(mcp.NewTool(
		"whiteboard_create_visit_edge",
		mcp.WithDescription("仅在处理 Whiteboard 相关问题时调用。创建一条从 Source 指向 Target 的 Whiteboard 边。"),
		mcp.WithRawInputSchema(json.RawMessage(edgeSchema)),
		mcp.WithOutputSchema[visitEdge](),
		mcp.WithReadOnlyHintAnnotation(false),
		mcp.WithDestructiveHintAnnotation(false),
		mcp.WithIdempotentHintAnnotation(false),
	), func(ctx context.Context, call mcp.CallToolRequest) (*mcp.CallToolResult, error) {
		var input visitEdge
		if err := call.BindArguments(&input); err != nil {
			return nil, errors.New("invalid visit edge input")
		}
		output, err := svc.createVisitEdge(ctx, input)
		if err != nil {
			return nil, err
		}
		return mcp.NewToolResultJSON(output)
	})

	server.AddTool(mcp.NewTool(
		"whiteboard_delete_visit_edge",
		mcp.WithDescription("仅在处理 Whiteboard 相关问题时调用。删除 Source 到 Target 的 Whiteboard 边。"),
		mcp.WithRawInputSchema(json.RawMessage(edgeSchema)),
		mcp.WithOutputSchema[deleteOutput](),
		mcp.WithReadOnlyHintAnnotation(false),
		mcp.WithDestructiveHintAnnotation(true),
		mcp.WithIdempotentHintAnnotation(false),
	), func(ctx context.Context, call mcp.CallToolRequest) (*mcp.CallToolResult, error) {
		var input visitEdge
		if err := call.BindArguments(&input); err != nil {
			return nil, errors.New("invalid visit edge input")
		}
		if err := svc.deleteVisitEdge(ctx, input); err != nil {
			return nil, err
		}
		return mcp.NewToolResultJSON(deleteOutput{Deleted: true})
	})
}

const emptyInputSchema = `{"type":"object","properties":{},"additionalProperties":false}`

const createNodeSchema = `{
  "type": "object",
  "properties": {
    "Workspace": {"type": "string", "description": "目标工作区名称；返回所属工作区的实际名称并保留大小写"},
    "Title": {"type": "string", "description": "纯文本节点标题；不做 Markdown 转义，创建时去除首尾空白"},
    "Session": {"type": "string", "description": "节点所属会话，单个字符串；不传或空字符串表示不设置"},
    "Description": {"type": "object", "additionalProperties": {"type": "array", "items": {"type": "string", "description": "Markdown 源文本；写入时转义孤立的 _、*，保留成对标记，规范化幂等；读取返回规范化后的文本"}}, "description": "按分区组织的 Markdown 描述；比对应以规范化后文本或渲染后文本为准，不得对写入前后的源文本做字节级 diff"}
  },
  "required": ["Workspace", "Title"],
  "additionalProperties": false
}`

const updateNodeSchema = `{
  "type": "object",
  "properties": {
    "Id": {"type": "string", "description": "要更新的节点 Id"},
    "Type": {"type": "string", "enum": ["Task", "Vision", "Wish"], "description": "必填，要写入的节点类型；保持类型不变时也必须显式传入当前值"},
    "Progress": {"type": "integer", "description": "0 到 100 的整数，例如 75 表示 75%。省略时保留原进度。", "minimum": 0, "maximum": 100},
    "Session": {"type": "string", "description": "节点所属会话。空字符串表示清空，省略时保留原会话。"}
  },
  "required": ["Id", "Type"],
  "additionalProperties": false
}`

const deleteNodeSchema = `{
  "type": "object",
  "properties": {
    "Id": {"type": "string", "description": "要删除的节点 Id"}
  },
  "required": ["Id"],
  "additionalProperties": false
}`

const edgeSchema = `{
  "type": "object",
  "properties": {
    "Source": {"type": "string", "description": "起点节点 Id"},
    "Target": {"type": "string", "description": "终点节点 Id"}
  },
  "required": ["Source", "Target"],
  "additionalProperties": false
}`
