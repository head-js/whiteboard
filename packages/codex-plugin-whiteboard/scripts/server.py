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
    version="0.0.1",
    instructions=(
        "当用户通过 @Whiteboard 唤起插件时，默认在当前 Thread 中全屏打开白板，并保留当前 Project。"
        "即使消息只有 @Whiteboard，也请直接调用一次 open_whiteboard，参数为 {}，无需追问。"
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
    """Open the whiteboard HTML page in the current thread."""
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
