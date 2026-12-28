# Codex Plugin：Python、Codex Desktop、HTML 的连接与验证

第一节记录 Whiteboard 的当前实现与实测结果。后续章节记录参考插件 `preset-codex-plugin` 的通信验证、页面实例和全屏调查，不能视为 Whiteboard 已通过相同验收。Thread / Agent 属于 Codex Desktop。

依据分为真实 Desktop 操作、官方接口定义、只读实现调查和待实现方案。不得将模拟环境、接口存在、注册成功或宿主接受请求当成实际调用已经成功。

## Whiteboard 0.0.2 的页面入口、画布刷新与工具可见性

**当前决定**：保留插件内的两个 MCP 服务声明。实测中，用户在 Thread A 打开白板后，Thread B 的 Agent 也能发现 7 个白板业务工具。当前配置未实现“只有打开白板的 Thread 才能看到业务工具”的目标。

### 生产构建与 Desktop 实地验收

Whiteboard 只在 Codex Desktop 插件中运行。每次修改后都要构建、安装本地插件，并在真实 Desktop 中验证受影响的功能。Vite 仅负责生产构建。项目不提供独立浏览器预览，不维护模拟宿主或测试脚本。

Whiteboard 沿用 [MCP Apps 官方 Quickstart](https://apps.extensions.modelcontextprotocol.io/api/documents/quickstart.html) 的单文件构建方式。前端源码位于 [src/](../packages/codex-plugin-whiteboard/src/)，使用 TypeScript、React 18、React Flow 12、Vite 6、Tailwind CSS 3 和 daisyUI 4。[Vite 配置](../packages/codex-plugin-whiteboard/vite.config.ts) 使用 `vite-plugin-singlefile` 将 JavaScript 和 CSS 内联到 `dist/index.html`。

**为什么保留单文件构建？** Codex Desktop 通过 `resources/read` 获取 HTML 文本。当前 Python MCP 通过 stdio 提供这一项页面资源，没有为 `dist/assets/` 提供 HTTP 静态文件服务。普通 Vite 构建生成的 `<script src="/assets/…">` 和 `<link href="/assets/…">` 会让浏览器按 URL 请求文件。即使 Python 另外注册 JS 和 CSS 资源，也没有已验证的机制能把这些浏览器请求自动转成 MCP 资源读取。单文件是本项目的交付选择，MCP 协议本身允许注册多个资源。

使用 pnpm 11 在仓库根目录执行以下命令。子项目独立维护 [pnpm-lock.yaml](../packages/codex-plugin-whiteboard/pnpm-lock.yaml)。

| 操作 | 命令 |
| --- | --- |
| 安装依赖 | `pnpm install` |
| 构建 Desktop 使用的页面 | `pnpm --filter codex-plugin-whiteboard run build` |
| 从已配置的本地市场安装或更新 | `codex plugin add codex-plugin-whiteboard@whiteboard-local` |

修改前端时编辑 `src/`。构建先按 [tsconfig.json](../packages/codex-plugin-whiteboard/tsconfig.json) 对 `src` 执行严格类型检查，再由 Vite 打包。Git 忽略 `dist/`，安装前需确认本次产物仅有 `dist/index.html`，且没有外部 JS 或 CSS 引用。

实地验收步骤

1. 核对安装目录中的 HTML 与本次产物一致。已有 Thread 可能仍连接旧 Python 进程，Desktop 也可能显示缓存页面。涉及 Python 或 `instructions` 改动时，在加载了新版服务的连接中验收。
2. 通过对话要求 Agent 打开白板。将指针悬停在左上角的 Whiteboard 标题上核对前端版本。若仍显示旧版，检查宿主资源读取记录，待新资源加载后再确认页面版本。首次 `reload` 前页面等待 Agent，刷新按钮禁用。项目名只由 Agent 通过 WebMCP 传入。
3. 在当前页面发现并调用 `reload`，核对返回的节点、边和画布实际显示。放大后点击「刷新」，确认画布重新绘制并恢复 75% 缩放。单独验证对话刷新时复用当前页面。
4. 记录实际覆盖范围和未验证事项。构建通过、安装成功或工具返回成功都不能单独证明页面行为正确。

### 两个 MCP 服务由谁启动

Codex Desktop 根据插件清单中的 `mcpServers` 读取 [插件的 .mcp.json](../packages/codex-plugin-whiteboard/.mcp.json)，分别处理两个服务。

| 服务 | 启动与连接方式 | 职责 |
| --- | --- | --- |
| `codex-plugin-whiteboard` | Codex Desktop 内部的 Codex App Server 创建 Python 子进程，通过 stdio 与其通信 | 提供 `open_whiteboard` 和构建后的 HTML，返回页面时注入业务服务地址并声明网络权限 |
| `backstage_whiteboard` | 系统独立启动外部服务。Codex App Server 和白板页面可分别通过 HTTP 连接 `http://127.0.0.1:20080/mcp-whiteboard` | 提供白板业务工具。刷新时由页面 JS 直接查询节点和边 |

### 0.0.1 跨 Thread 实测

以下记录只涉及 Agent 能否在工具列表中发现 `backstage_whiteboard`，未调用业务工具。

| 条件 | 观察结果 |
| --- | --- |
| 已从全局配置删除业务服务，插件尚未声明该服务 | 当前 Thread 看不到业务工具，仍能看到 `open_whiteboard` |
| 插件已声明业务服务并启用，尚无任何 Thread 打开白板 | 未验证 |
| 用户在 Thread A 打开白板后，在 Thread B 检查工具列表 | Thread B 能发现 7 个业务工具 |

这次观察无法确定业务工具首次出现的时机，也无法推断所有 Thread 的可见性。插件禁用或卸载后的可见范围尚未验证。

[Thread Entrypoint 规范](https://github.com/openai/mcp-extensions/blob/main/docs/spec.md#thread-entrypoint) 规定每个 Thread 打开独立的页面实例。页面实例归属与 Agent 能发现哪些 MCP 工具是两个独立问题。接入 Python 前，实测单独发送 `@Whiteboard` 只传递了插件引用，不能依赖 `defaultPrompt` 自动调用工具。

### 从启动进程到显示页面

1. Codex App Server 以插件安装目录为工作目录，执行 `python3 scripts/server.py`。该解释器需能导入 `mcp==2.4.1`，安装命令见 [server.py](../packages/codex-plugin-whiteboard/scripts/server.py)。
2. Codex App Server 通过标准输入向 Python 发送 JSON-RPC 请求，从标准输出读取响应。Python 使用官方 MCP SDK 处理协议，不监听网络端口。
3. Python 在 MCP 初始化响应的 `instructions` 中指导 Agent 处理打开请求（包括单独的 `@Whiteboard`）。Agent 按当前 Thread ID 在 `list_threads` 中取得 `projectId`，再由 `list_projects` 取得项目 `label`，随后调用一次 `open_whiteboard({})`。如果无法确定项目名，报告原因并停止。该工具通过 `resourceUri` 关联 HTML，声明 `thread` 入口与 `preferredModelDisplayMode: fullscreen`。
4. Agent 在原 Thread 中打开白板。Codex Desktop 负责调用工具、请求 HTML 资源并加载页面。Python 读取固定文件 `dist/index.html` 并返回其内容。
5. HTML 向 Codex Desktop 发送 `ui/initialize`，收到成功响应后发送 `ui/notifications/initialized`。如果宿主未报告 fullscreen，页面再请求 `ui/request-display-mode`。Codex Desktop 决定实际面板布局。

**人工验收**：在已有 Project 的指定 Thread 打开 Whiteboard，核对 Thread 和 Project 不变、继续对话后画布仍可见。单独记录是否无需手动展开即可占满主工作区。仅在右侧栏出现或宿主返回 fullscreen 均不能证明自动展开成功。

### 绘制与刷新画布

[desktop.ts](../packages/codex-plugin-whiteboard/src/desktop.ts) 在初始化后通过 `document.modelContext.registerTool` 注册 `reload`。Agent 要在当前 Thread 的白板页面会话中发现并使用完整工具名。首次绘制和对话刷新均传入 `{ "highlight": "Amuro" }` 这样的参数，其中 `Amuro` 应替换为实际 Project 的 `label` 原值。没有默认名称。页面严格比较 `Workspace === highlight`，没有匹配项时仍显示全部节点。

[App.tsx](../packages/codex-plugin-whiteboard/src/App.tsx) 的刷新按钮复用该页面上一次成功加载的 `highlight`，首次成功之前不可用。按钮与 WebMCP 共用以下流程。

1. [service.ts](../packages/codex-plugin-whiteboard/src/service.ts) 的 `getBoard()` 通过 [http.ts](../packages/codex-plugin-whiteboard/src/http.ts) 并行调用 `whiteboard_list_visit_nodes` 和 `whiteboard_list_visit_edges`。服务地址只由 [server.py](../packages/codex-plugin-whiteboard/scripts/server.py) 读取 `.mcp.json`，在返回页面资源时替换 HTML 中的 `__WHITEBOARD_MCP_URL__`。
2. [whiteboardLayout.ts](../packages/codex-plugin-whiteboard/src/whiteboardLayout.ts) 按依赖边的弱连通分量划分 Twig（含孤立节点），由 Dagre 在各 Twig 内从左向右布局，再按各 Twig 的最小节点 ID 排序，左对齐纵向排列。请求或校验失败保留旧图。
3. [Whiteboard.tsx](../packages/codex-plugin-whiteboard/src/Whiteboard.tsx) 整体重绘，在 75% 缩放下对准左上节点。WebMCP 返回完整的 `{ nodes, edges }`。
4. [VisitNode.tsx](../packages/codex-plugin-whiteboard/src/VisitNode.tsx) 的工作区按钮通过 `ui/message` 将卡片追加到当前草稿，指定 `target: "active"` 和 `send: false`。底部对话记录由 Desktop 提供。

### 前端实地验收记录（当时构建版本 0.0.3）

2026-12-28 在 Codex Desktop 26.1218.51550 的 `whiteboard` Project 中完成生产构建、安装和页面实测。构建产物和安装目录中的 HTML 校验值一致。新页面的标题提示为 `Whiteboard 0.0.3`。

| 操作 | 实际结果 |
| --- | --- |
| 打开页面，尚未调用 WebMCP | 显示「等待 Agent 加载白板…」，刷新按钮禁用 |
| 按当前 Project 的 label 调用 `reload({ highlight: "whiteboard" })` | 返回 36 个节点、16 条边，页面 36 张卡片的标题与返回数据逐一匹配。没有同名 Workspace，全部节点仍可见 |
| 放大到 90% 后点击「刷新」 | 加载中按钮禁用，完成后恢复 75% 缩放和 36 张卡片 |
| 缩小到 63% 后在同一页面再次调用 WebMCP | 恢复 75% 缩放，返回 36 个节点、16 条边，卡片标题再次全部匹配 |

本次 Thread 仍连接 0.0.1 Python 进程，旧安装目录已被清理。首次资源读取失败后 Desktop 仍展示了缓存页面。为验证本次前端，临时将旧进程读取的 `dist` 路径指向 0.0.3 安装产物，确认新页面版本后完成上述实测，随后移除临时链接。此次未覆盖新版 Python 进程在新连接中收到单独的 `@Whiteboard` 后能否引导 Agent 完成全部步骤，也未验证实际草稿追加。

### 谁启动 Python，何时启动

**本机观察**（参考插件 0.0.7）：Python 进程的直接父进程为 Desktop 内的 `codex app-server`，工作目录为参考插件的安装缓存目录。进程树能确认启动方，无法确定启动发生在 Desktop 启动、Thread 启动还是首次工具调用时。多个 Thread 是否复用进程也未实测。

**默认策略**：根据 [Codex MCP 文档](https://developers.openai.com/codex/mcp)，对于已启用的可选 stdio 服务，Codex 在没有可用工具列表缓存时随 Thread 启动服务。有可用缓存时，可以延迟至首次调用工具。设置 `features.mcp_lazy_stdio_startup = false` 会让这些服务随 Thread 启动。

**项目建议**：沿用 Codex 默认策略，无需显式设置该开关。它控制服务进程的启动时机，无法保证只在用户发送 `@Whiteboard` 时启动。进程启动与打开白板是两个独立事件，用户显式打开页面的需求由页面入口处理。

## 参考插件的三个参与方与 Plugin 的含义

| 参与方 | 实际职责 |
| --- | --- |
| Python | 参考插件的 MCP 进程，提供实验工具，声明并返回 HTML 资源，记录调用回执 |
| Codex Desktop | 维护 Thread / Project，从 Python 获取 HTML 并加载页面，提供沙箱消息桥，将页面请求交给对应 Thread 或 Python 连接 |
| HTML / JavaScript | 维护页面状态，计算布局，渲染 DOM，主动读取数据，注册可被调用的 JS 回调 |

“MCP Apps”是这三者如何连接和通信的官方协议名称，不是第四个参与方。Python 不渲染页面；HTML 负责渲染；Codex Desktop 负责加载与通信转发。

Plugin 是打包和注册这些内容的载体。Python 声明 HTML 资源，并不意味着 Python 负责计算 DOM。将 MCP 配置放进 Plugin，也不自动证明它只对用户选定的 Thread 可见。

本项目需要：

- 用户显式开启，不依靠 Skill 自动匹配或 prompt 约定。
- 白板保留在原 Thread、原 Project 内，继续对话后仍能看到。
- Thread 可触发 HTML 的 JS；HTML 可自己读取 MCP 数据、计算布局和更新页面，模型不必转交完整节点/边 JSON。
- 多个选定 Thread 可以使用同一个业务服务；页面状态按实例区分。
- 不能以半宽 Right Sidebar 或滚动对话中的卡片代替主工作区画布。

## HTML 文件、页面实例与 ID 的对应关系

Plugin 内置的是 HTML 文件。Codex Desktop 每次打开它，创建的是一个运行中的页面实例，拥有自己的 `window`、`document`、DOM、JS 内存状态和页面工具注册记录。

```text
Plugin 内置的一份 HTML
    ├── Thread A 打开 → HTML instance A → 页面 ID A
    └── Thread B 打开 → HTML instance B → 页面 ID B
```

按 thread entrypoint 的对话归属约定，两个 Thread 各自打开一次，得到两个页面实例、两个不同的页面 ID。HTML 文件可共用、业务服务可共用，不表示页面实例共用。Python 实际进程或连接的数量由 Desktop 管理，不能根据页面数量推断。

| 标识 | 谁分配 | 标识什么 |
| --- | --- | --- |
| Thread ID | Codex Desktop | 一段对话 |
| 页面会话 ID，例如 `session:c7ec8ec2-24a9-4e0d-870f-21ab1e18004f` | Codex Desktop | 一次已打开的 HTML 页面；浏览器控制工具用它取得页面句柄 |
| HTML `instance_id` | 本项目页面 JS | 本项目为交叉核对而生成的页面标记，不是 Desktop 的页面 ID |
| 实验 `run_id` | 本项目 Python | 一组实验记录，不是 Thread ID 或页面 ID |
| HTML 资源 URI | Python 的工具/资源定义 | HTML 文件资源；多个页面实例可以使用同一个资源 URI |

Codex Desktop 在提供给当前对话的页面会话信息里给出页面 ID。Agent 从实际会话信息取得它，不能猜测、硬编码或拿 `run_id` 替代。关闭实例后不能继续调用该页面；重新打开需取得新的有效页面句柄。

实际绑定关系：

```text
Codex Desktop 的 Thread
    └── 已打开 HTML 实例（Desktop 分配页面 ID）
            ├── 页面注册的 JS 回调
            └── 提供该 HTML 的 Python MCP 连接
```

Agent 指定页面 ID，才能定位到相应实例的 JS。相同标题或相同 HTML 文件名不足以定位实例。

双 Thread 独立实例的归属来自入口规范；下面的 JS 回调实测是同一 Thread 中一个页面实例的两次调用，不冒充已完成双 Thread 隔离实测。

## 已完成的真实通信验证

验证日期：2026-12-27。Desktop：**26.1218.51550 (48034)**。Plugin：**0.0.7**。MCP client 自报：**codex-mcp-client 0.180.0-alpha.5.1**。

| 方向 | 结果与边界 |
| --- | --- |
| Agent → Python | 已通；Python 工具返回匹配 nonce 的接收收据 |
| HTML → Python | 已通；HTML 经 Desktop 消息桥调用 Python 工具，Python 收到三次实际调用 |
| HTML → Agent | 已通；当前 Thread 收到页面消息，Agent 使用 model-only 工具回执同一个 nonce |
| Agent → HTML / JS | 已通；Agent 通过浏览器控制工具发现并调用 WebMCP 页面工具，同一实例计数从 0 → 1 → 2 |
| Python → HTML | 工具请求的响应返回通道已使用；通用的主动 topic 消息中心尚未实现或验证 |
| Python → 当前 Thread / Agent | 尚未证明主动唤起能力；不能将模型生成服务调用等同于继续执行当前 Thread |

这些结论基于真实调用和接收端记录。Python 返回结果并不等于 Python 主动调用 Agent；HTML 接收到返回值也不等于任意主动推送通道已经可用。

## HTML → 当前 Thread / Agent

### 结论与验证范围

在 Codex Desktop 的 MCP App HTML 内，可以使用浏览器标准的 `window.parent.postMessage()`，发送 MCP Apps 的 `ui/message` JSON-RPC 请求。Desktop 接收该请求，将消息交给 App 所属的现有 Thread，由该 Thread 的 Agent 处理。

本项目已于 2026-12-27 在真实 Desktop **26.1218.51550**、`preset-codex-plugin` **0.0.7** 上验证。验证不是模拟宿主，也不是页面自行调用自己的 JS。

本项目使用 **thread entrypoint**。下面关于“当前 Thread”的结论以这个入口为前提；不使用 global entrypoint，不创建新对话，不改变 Project。

### 谁提供什么

| 对象 / 能力 | 提供者 | 职责 |
| --- | --- | --- |
| `window.parent`、`postMessage()`、`message` 事件 | 浏览器 | iframe 与父窗口之间传递消息 |
| 沙箱消息桥和 `ui/message` 请求处理程序 | Codex Desktop / OpenAI 的 MCP Apps 运行环境 | 接收协议消息，找到 App 所属 Thread，转交消息 |
| 请求 ID、Promise 匹配和超时处理 | Plugin 前端自己实现，或使用 MCP Apps SDK | 将宿主响应与原请求对应 |
| 当前 Thread 的 Agent | Codex 对话运行时 | 接收 App 来源的消息并进行处理 |

这条实际验证路径不依赖 `window.App`、`window.whiteboardClient` 等假定的全局业务对象，也没有使用 `fetch`。宿主提供的是消息协议处理能力。

### 消息格式

HTML 先完成 MCP Apps 初始化：

1. 发送 `ui/initialize` 请求，提供 `appInfo`、`appCapabilities` 和 `protocolVersion`。
2. 等待宿主响应，读取 `hostInfo`、`hostCapabilities`、`hostContext`。
3. 发送 `ui/notifications/initialized` 通知。
4. 再发送下列 `ui/message` 请求。

```js
window.parent.postMessage({
  jsonrpc: "2.0",
  id: "当前页面内唯一的请求编号",
  method: "ui/message",
  params: {
    role: "user",
    content: [{ type: "text", text: "交给当前 Thread 的消息" }],
    _meta: {
      "openai/message": {
        target: "active",
        send: true
      }
    }
  }
}, "*");
```

- `role`：这里使用 `"user"`；宿主仍会标明内容来自 MCP App，不使其成为系统或开发者指令。
- `content`：本次验证使用 text 块数组。
- `_meta["openai/message"].target: "active"`：在本项目的 thread entrypoint 下，目标为 App 所属现有 Thread。不要传 `"new"`。
- `send: true`：实际发送消息，可触发 Agent 处理。
- `send: false`：官方定义为追加到草稿，供用户编辑后发送；这是文档定义，本次消息实验验证的是 `true`。
- 此方法不接受供 HTML 任意指定其他 Thread 的 `threadId`。
- `"*"` 是本次代码使用的 `postMessage` targetOrigin；接收宿主消息时必须检查 `event.source === window.parent`，并按请求 ID 匹配，不能接受任意窗口发来的响应。

这些协议方法由宿主处理；`postMessage` 本身只是浏览器传输方法。

### 如何接收响应

页面通过浏览器的 `window.addEventListener("message", listener)` 接收宿主消息。只处理父窗口发送的 JSON-RPC 消息，按 `id` 找到对应的待完成请求：

```js
// pending 是 Plugin 前端自己创建的 Map，不是宿主注入对象。
window.addEventListener("message", event => {
  if (event.source !== window.parent) return;
  const message = event.data;
  if (!message || message.jsonrpc !== "2.0") return;
  const call = pending.get(message.id);
  if (!call) return;
  pending.delete(message.id);
  clearTimeout(call.timer);
  if (message.error) call.reject(new Error(message.error.message));
  else call.resolve(message.result);
});
```

完整的请求 ID、pending Map、超时和初始化实现见 `packages/preset-codex-plugin/ui/widget.html`。上面是该处理方式的摘录，不是可独立运行的完整脚本。

### 调用链与成功判定

```text
Plugin HTML
→ 浏览器 window.parent.postMessage(ui/message)
→ OpenAI 沙箱桥 / Desktop 的 MCP Apps 请求处理程序
→ 当前 App 所属 Thread 的消息输入
→ 当前 Thread 的 Agent
```

`ui/message` 返回响应，只证明宿主处理了请求。若要证明 Agent 实际收到消息，必须在 Agent 端观察到相同的消息标记，并由 Agent 确认。

本次真实验证：

- HTML run：`1cbaff8f-c9aa-47e6-8e29-8cf95e017d2f`。
- HTML instance：`7fd9e121-db35-4af0-8f03-05beedfaa2fc`。
- 消息 nonce：`h-a-98ef6cb0-4c4a-4dc1-8682-22724dcf3e83`。
- 当前 Thread 实际收到了该 App 发起的消息；消息来源中包含相应的 MCP App session。
- Agent 调用了 Python MCP 的 model-only 工具 `probe_agent_ack`，传入相同 run 和 nonce。
- Python 接收端收据 ID：`8ff0d621-e99c-4f83-8523-fe20d11e1b47`，`direction: "html_to_agent"`、`receiver: "thread_agent"`。

`probe_agent_ack` 是本项目为了确认消息到达而实现的工具，不是发送消息所必需的 Codex 内置 API。正常产品可以直接发送业务消息，不必经过 Python 才能发出 `ui/message`。

## HTML → Python：谁在监听、谁在转发

本次页面直接实现 JSON-RPC over `postMessage`，没有引入 npm SDK，也没有使用 `fetch` 访问 Python。

```text
HTML 的 JavaScript
  window.parent.postMessage({method: "tools/call", ...})
    ↓
父级沙箱承载页面的桥接代码
  接收浏览器 message，经过 Desktop 建立的消息端口转交
    ↓
Codex Desktop 的 MCP Apps 请求处理程序
  识别 tools/call，按当前页面身份找到所属 Python MCP 连接
    ↓
Desktop 的 MCP client
  将请求写入 Python 的 stdin
    ↓
Python server.py
  读取 JSON-RPC，执行真实工具，将结果写入 stdout
    ↓
Desktop → 沙箱消息桥 → HTML 的 message 事件
```

Python 监听自己的 stdin，不监听浏览器 DOM 的 `message` 事件。HTML 的父窗口是宿主安排的沙箱承载/代理页面；其桥接代码接收消息，再交给 Desktop 的请求处理程序。监听和转发程序由 Codex Desktop / OpenAI 运行环境提供。

本次实际请求的结构：

```json
{
  "jsonrpc": "2.0",
  "id": "当前页面内唯一的请求编号",
  "method": "tools/call",
  "params": {
    "name": "probe_html_to_mcp",
    "arguments": {
      "run_id": "本页面的实验 run_id",
      "nonce": "本次调用的唯一值"
    }
  }
}
```

`probe_html_to_mcp` 由本项目的 Python 实现，通过 Python 的 `tools/list` 提供，允许页面调用。Desktop 使用提供该 HTML 的 MCP 连接转发，不从任意全局 MCP 目录寻找同名工具。

对应的页面初始化响应包含 `hostCapabilities.serverTools`。本项目的 Python 是 stdio 服务；页面不需要 HTTP 地址，也没有获得进程访问权限。

实际 run `1cbaff8f-c9aa-47e6-8e29-8cf95e017d2f` 中，Python 记录了三次 `html_to_mcp` 接收事件，并返回各自匹配的 nonce。页面启动时的控制请求不代替这三次显式实验。

### SDK 对象从哪里来

如果未来使用 `@modelcontextprotocol/ext-apps`，它需要由项目安装、锁定版本并构建进前端 JS。`App` 是该库导出的类，实例由前端自己创建，不是 `window` 上自动存在的业务对象。

`App.callServerTool({name, arguments})` 封装的是上述宿主消息桥请求，实际工具仍由所属 Python 连接提供。它不会创建业务工具，也不能自行选择另一个 MCP 地址。

若改用 MCP 客户端库直接连接 HTTP MCP，那是另一种网络方案：前端主动创建 `Client` 和 HTTP transport，经浏览器网络能力访问地址，需要相应网络权限、CSP 和 CORS。本次已验证的 HTML → Python 通道不使用该方案。

## Agent → HTML / JS：注册和调用是两步

### 页面注册的是含有函数的 JavaScript 对象

```js
document.modelContext.registerTool({
  name: "页面自己定义的工具名",
  description: "该页面操作的用途",
  inputSchema: { /* 参数定义 */ },
  execute: async function (data) {
    // 由页面作者实现，在这个页面中处理 data、更新状态和 DOM。
  }
});
```

这是接口结构说明，不是当前 demo 的完整注册代码。当前实际工具名为 `probe_html_receive` 和 `probe_html_snapshot`，实现位于 `packages/preset-codex-plugin/ui/widget.html`。

注册参数不是纯 JSON：名字、描述和 schema 可以序列化，`execute` 是函数。浏览器记录工具定义与页面内回调的对应关系，不会把回调源码当成 JSON 交给 Agent。

`document.modelContext` 由支持该能力的 Desktop 浏览器环境提供，不是 Plugin 自己假定的全局业务对象。注册成功只证明登记完成，不能代替实际调用验证。

### Agent 的真实调用链

```text
当前 Thread 的 Agent
→ 调用 mcp__cua_repl.js 浏览器控制工具
→ 在该工具的 JavaScript 运行环境里取得指定 HTML 的页面句柄
→ 从该页面发现 WebMCP 工具定义和有效调用名
→ 经宿主请求调用指定工具
→ 浏览器在所属 HTML 内执行 execute(data)
→ 结果经工具返回 Agent
```

本次使用的接口顺序如下。执行时按工具要求分次调用并读取浏览器文档；以下展示依赖关系，省略实际会话 ID、完整工具名和参数：

```js
const browser = await cua.getBrowser({ id: "mcpapps" });
// 先读取工具返回的浏览器文档。
const tab = await browser.tabs.get(实际页面会话ID);
const capability = await tab.capabilities.get("webmcp");
const tools = await capability.fetchTools();
await tools.call(发现得到的完整工具名, 参数);
```

- `cua`：浏览器控制工具运行环境提供的对象，不在 HTML 的 `window` 上，也不在 Thread 模型本身的内存中。
- `browser`、`tab`、`capability`、`tools`：上面代码逐步取得的局部变量。Thread 不自带一个叫 `tab` 的全局变量。
- 页面 ID：Codex Desktop 为已经打开的 HTML 实例分配；来自当前会话信息。
- 完整工具名：通过真实工具发现取得，宿主可能添加注册标识后缀；不能仅凭页面声明的短名称猜测。

这次证明的是 **Agent 通过浏览器控制工具调用页面 JS**。没有证明页面注册后，会自动变成 Agent 普通 MCP 工具目录中的工具。不能假定没有该浏览器工具的其他 Agent 运行环境也拥有同样的调用入口。

### 真实回调记录

- Desktop 页面 ID：`session:c7ec8ec2-24a9-4e0d-870f-21ab1e18004f`。
- Python run：`79d84714-c057-46b5-bcd3-7822b9512ab1`。
- HTML instance：`ec4685ea-0bc4-4a67-882c-2a27137316a5`。
- 实际发现的调用名：`probe_html_receive__5bd54642-e4e7-4d45-a1ec-04b92386ea4b`。
- 两次 nonce：`a-h-real-desktop-01`、`a-h-real-desktop-02`。
- 返回的 `visible_revision` 分别为 1、2，页面计数从 0 → 1 → 2；两次返回相同 instance。
- Python 保存的交叉回执 ID：`d9b08fba-15fa-4b86-92c5-26148633769d`、`2c6f0540-3250-448e-9eda-a1ce4a031d5e`。
- 页面记录 `transport: "webmcp"`。页面另行实现的 `postMessage` 工具接收分支没有参与本次回调。

这些 ID 是历史证据，不应作为以后调用时的固定参数。

## Topic 消息中心：需求与当前状态

需求是独立的发布/订阅消息中心：Python 和 HTML 监听 topic，并由消息中心分发消息。已验证的 Desktop 消息桥是请求转发机制，不能直接当作通用 topic 消息中心。

如果采用该方案，应由项目明确实现或部署消息中心，并定义 topic 范围、消息编号、确认、保留、断线重连和页面关闭后的处理方式。

- Python 作为客户端订阅、发布消息。
- HTML 可通过 WebSocket，或 SSE 接收加 HTTP 发布，连接该中心；这需要对应的前端网络权限和连接配置。
- Agent 不会因为某个 topic 收到消息就自动执行。若要触发当前 Thread，可由 HTML 收到事件后通过已经验证的 `ui/message` 转交。

本项目尚未实现这个中心；不能写成 Codex Desktop 已经提供的内置消息服务。

## Sampling 的术语边界

MCP 的 `sampling/createMessage` 指 **MCP 服务请求客户端替它调用一次模型生成**：发送消息和生成参数，取回模型输出。从调用者视角，更直白的名称是“请求模型生成”。术语 sampling 来自模型根据概率分布选择后续 token 的生成过程。

它不包含“唤起指定 Thread、恢复 Agent、开始工具执行循环”的含义，不能用其成功或失败代替 Python → 当前 Thread 的验证。

真实 Desktop MCP client 的初始化能力里没有 `sampling`。本次没有越过能力声明强行发送请求，也没有得到它能主动唤起当前 Thread 的证据。

## 全屏显示与主工作区展开

### 结论

在 Desktop **26.1218.51550 (48034)** 上，页面的显示模式与原生面板展开是两项不同状态。公开的页面显示模式请求没有暴露“将当前 Thread 内的面板展开到整个主工作区”的独立操作。

Plugin **0.0.6** 曾自动请求 `fullscreen`，但实际仍出现在 Right Sidebar，需要用户手动点击宿主展开按钮。自动铺满主工作区的需求没有成功实现。**0.0.7** 保留显示模式诊断和手动请求按钮，不能因为版本更新就认为这个限制已经解决。

### 已观察到的证据

1. 页面完成 `ui/initialize`、`ui/notifications/initialized` 后，发送 `ui/request-display-mode`，参数 `{ "mode": "fullscreen" }`。
2. 用户在原 Thread 中观察到右侧栏，并通过宿主的展开按钮手动放大页面。
3. Desktop 日志同时记录 `displayMode=fullscreen`、`fullSurface=false` 和 `hostedInThreadScrollLayout=true`。初始化已完成且没有沙箱错误，原因不再是缺少初始化。
4. 只读检查本机 Desktop 渲染器确认两条不同状态路径：显示模式请求改变页面模式并打开/选择内容面板；原生面板最大化则修改另一个工作区布局状态。
5. 对于已处于同一显示模式的请求，渲染器可能忽略模式切换并返回当前模式，不因此执行原生面板最大化。
6. 公开显示模式请求中的 `mode` 及已调查的 OpenAI 扩展、旧版桥接接口，没有提供对应的面板最大化参数或方法。
7. 后续 0.0.7 的真实页面同样报告 `fullscreen`，但页面视口约为 679×769；该模式名称本身不证明横向占满主工作区。

上述实现调查均为只读操作，没有修改应用包、用户原生布局状态、偏好设置或调用隐藏宿主操作。

### 不能作为解决方案的做法

- 宿主返回 `fullscreen`，不能直接当作全宽展示的成功证据。
- 重复请求相同模式、修改 HTML 为 `100vw`、变更 HTML 资源 URI，都不增加控制外层宿主布局的能力。
- 在模式之间切换只改变模式，不等于获得原生展开操作。
- 曾尝试 global entrypoint：确实打开了完整界面，但落入独立、无 Project 的对话，违反保留原 Thread / Project 的要求，已从 demo 移除。
- 用户手动展开成功，只证明页面能在该尺寸正常工作，不证明 Plugin 能自动触发展开。

### 宿主需要提供的能力与验收条件

要满足自动展开，Desktop 需要公开作用于当前页面实例的主工作区展开操作，或将某个受支持的请求/设置明确映射到该原生布局操作。它必须保留原 Thread 与 Project，并让对话输入框继续可用。

验收条件：从 Amuro 的已有 Thread 打开白板，不经过手动展开即可占据主工作区；Thread ID 与 Project 保持不变；继续发送消息并收到回复后，画布仍然可见。返回同名显示模式不构成验收。

### 历史版本中已定位的问题

- 最初使用系统不存在的 `python`，导致新连接启动失败；已改为系统 `python3`。
- 0.0.4 的页面缺少完整初始化，出现宿主超时；随后补齐消息桥握手。
- 0.0.5 的 global entrypoint 打开了独立无 Project 对话，不满足要求。
- 0.0.6 改为 thread entrypoint，保留原 Thread / Project；主工作区自动展开问题依然独立存在。
- 0.0.7 用于真实通信方向验证，不代表白板产品或自动全屏功能已经完成。

## 官方依据与证据来源

- [MCP Apps：JSON-RPC over postMessage](https://github.com/modelcontextprotocol/ext-apps/blob/main/specification/draft/apps.mdx#communication-protocol)
- [OpenAI：Thread entrypoint 与对话归属](https://github.com/openai/mcp-extensions/blob/main/docs/spec.md#thread-entrypoint)
- [OpenAI：ui/message 的当前对话与发送/草稿参数](https://github.com/openai/mcp-extensions/blob/main/docs/spec.md#uimessage-extensions)
- [OpenAI：Desktop WebMCP](https://github.com/openai/mcp-extensions/blob/main/docs/spec.md#webmcp)
- [MCP：模型生成服务定义](https://modelcontextprotocol.io/specification/2025-06-18/client/sampling)
- [MCP Apps 显示模式类型](https://github.com/modelcontextprotocol/ext-apps/blob/main/src/spec.types.ts)
- [OpenAI MCP Extensions](https://github.com/openai/mcp-extensions/blob/main/docs/spec.md)
- [旧版页面桥接的显示模式接口](https://developers.openai.com/plugins/reference#request-another-presentation-mode)
- [相关报告与 OpenAI Support 回复](https://community.openai.com/t/desktop-web-fullscreen-cant-tell-the-side-panel-from-expanded-fullscreen-and-safearea-insets-bottom-stays-0-under-the-composer/1416022)

最后一个外部报告涉及 Web 客户端，只用于辅助辨析显示模式与展开状态；Desktop 结论来自用户实际观察、本机 Desktop 日志与只读实现调查。本文中的 nonce、收据和页面计数来自真实 Desktop 通信记录，不来自模拟宿主。
