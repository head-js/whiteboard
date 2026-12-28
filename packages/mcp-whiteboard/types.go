package whiteboard

type visitNode struct {
	Id          string              `json:"Id" jsonschema_description:"节点 Id，格式为 大写(Workspace.Name)-任务Index，如 AMURO-1；稳定标识，Workspace 改名后不变"`
	Type        string              `json:"Type" jsonschema:"enum=Task,enum=Vision,enum=Wish" jsonschema_description:"节点类型，始终为 Task、Vision 或 Wish。"`
	Workspace   string              `json:"Workspace" jsonschema_description:"所属工作区的实际名称，保留大小写"`
	Session     string              `json:"Session" jsonschema_description:"节点所属会话，单个字符串；未设置时为空字符串"`
	Title       string              `json:"Title" jsonschema_description:"纯文本标题；不做 Markdown 转义，创建时去除首尾空白"`
	Description map[string][]string `json:"Description" jsonschema_description:"各分区字符串值为规范化后的 Markdown 源文本；比对应以规范化后文本或渲染后文本为准"`
	Progress    string              `json:"Progress" jsonschema_description:"百分比整数，如 \"75%\"；经 whiteboard_update_visit_node 更新"`
}

type visitEdge struct {
	Source string `json:"Source"`
	Target string `json:"Target"`
}

type visitNodeCreateInput struct {
	Workspace   string              `json:"Workspace,omitempty"`
	Title       string              `json:"Title,omitempty"`
	Session     string              `json:"Session,omitempty"`
	Description map[string][]string `json:"Description,omitempty"`
}

type visitNodeUpdateInput struct {
	Id       string  `json:"Id"`
	Type     string  `json:"Type"`
	Progress *int64  `json:"Progress,omitempty"`
	Session  *string `json:"Session,omitempty"`
}

type visitNodeDeleteInput struct {
	Id string `json:"Id"`
}

type visitNodesOutput struct {
	VisitNodes []visitNode `json:"visit_nodes"`
}

type visitEdgesOutput struct {
	VisitEdges []visitEdge `json:"visit_edges"`
}

type deleteOutput struct {
	Deleted bool `json:"deleted"`
}
