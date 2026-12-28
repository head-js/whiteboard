"""Serve the Whiteboard thread entrypoint over MCP stdio.

Install (Homebrew Python): python3 -m pip install --user --break-system-packages mcp==2.4.1
"""
import json
from html import escape
from pathlib import Path
from urllib.parse import urlsplit

from mcp.server import MCPServer

mcp = MCPServer(
    "codex-plugin-whiteboard",
    version="0.0.2",
    instructions=(
        "当用户要求打开白板（包括只发送 @Whiteboard）时，无需追问，按以下步骤在当前 Thread 和 Project 内打开并绘制。"
        "先用 Codex Desktop 的 list_threads 按当前 Thread ID 查找 projectId，再用 list_projects 按 projectId 查到 label。"
        "使用当前 Thread 的准确 ID（如环境变量 CODEX_THREAD_ID），不能假定列表首项就是当前 Thread。"
        "若当前 Thread 无所属 Project 或无法取得 label，请说明原因并停止，不猜测目录名。"
        "取得 label 后调用一次 open_whiteboard({})，然后通过浏览器控制工具定位本次打开的 mcpapps 页面会话，"
        "发现该页面的 WebMCP 工具，用实际发现的完整工具名调用 reload，参数为 {\"highlight\": 当前 Project 的 label 原值}。"
        "后续对话要求刷新时，在当前白板页面上再次调用 reload，传入同一 Project 的 label，无需重新打开。"
        "页面会自行加载节点和边。以 reload 的实际结果确认绘制，失败时报告错误。"
        "如果用户另有明确指示，请遵循用户的指示。"
    ),
)
ROOT = Path(__file__).resolve().parents[1]
HTML = ROOT / "dist" / "index.html"
SERVERS = json.loads((ROOT / ".mcp.json").read_text(encoding="utf-8"))["mcpServers"]
MCP_URL = SERVERS["backstage_whiteboard"]["url"]
MCP_ORIGIN = urlsplit(MCP_URL)._replace(path="", query="", fragment="").geturl()
URI = "ui://codex-plugin-whiteboard/index.html"
DISPLAY = {"availableDisplayModes": ["fullscreen"], "preferredDisplayMode": "fullscreen"}


@mcp.tool(
    title="Whiteboard",
    structured_output=False,
    meta={
        "ui": {"resourceUri": URI, "visibility": ["model"]},
        "openai/ui": {
            "entrypoints": [{"type": "thread"}],
            "preferredModelDisplayMode": "fullscreen",
        },
    },
)
def open_whiteboard() -> str:
    """打开当前 Thread 的白板。打开后须在该页面调用 WebMCP reload，传入当前 Project 的 label 作为 highlight。"""
    return "Whiteboard"


@mcp.resource(
    URI,
    name="Whiteboard",
    mime_type="text/html;profile=mcp-app",
    meta={
        "ui": {**DISPLAY, "prefersBorder": False, "csp": {"connectDomains": [MCP_ORIGIN]}},
        "openai/ui": {**DISPLAY, "permissions": {"loopbackNetwork": {}}},
    },
)
def whiteboard_html() -> str:
    return HTML.read_text(encoding="utf-8").replace("__WHITEBOARD_MCP_URL__", escape(MCP_URL))


if __name__ == "__main__":
    mcp.run(transport="stdio")
