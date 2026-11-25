#!/usr/bin/env python3
"""CINEMAFORGE local adapter for a ComfyUI process on this computer.

Loopback-only by default. Browser origins are allow-listed to reduce the risk
of unrelated websites sending jobs to a local ComfyUI instance.
"""
from __future__ import annotations
import json, os, re, urllib.error, urllib.parse, urllib.request
from pathlib import Path, PurePosixPath
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HOST = "127.0.0.1"
PORT = int(os.environ.get("FORGE_BRIDGE_PORT", "8765"))
COMFY_URL = os.environ.get("COMFY_URL", "http://127.0.0.1:8188").rstrip("/")
MAX_BODY = 8 * 1024 * 1024
ALLOWED_ORIGINS = {
    item.strip() for item in os.environ.get(
        "FORGE_ALLOWED_ORIGINS",
        "https://engine-preview.cinemaforge.pages.dev,https://cinemaforge.pages.dev"
    ).split(",") if item.strip()
}

def safe_subfolder(value: str) -> bool:
    if not value:
        return True
    path = PurePosixPath(value.replace("\\", "/"))
    return not path.is_absolute() and all(part not in {"", ".", ".."} for part in path.parts)

def comfy_request(path, method="GET", payload=None):
    data = json.dumps(payload).encode() if payload is not None else None
    req = urllib.request.Request(COMFY_URL + path, data=data,
        headers={"Content-Type": "application/json"} if data else {}, method=method)
    with urllib.request.urlopen(req, timeout=30) as response:
        body = response.read()
        if "application/json" in response.headers.get("Content-Type", ""):
            return json.loads(body.decode("utf-8"))
        return body

class Handler(BaseHTTPRequestHandler):
    server_version = "CINEMAFORGE-Local-Bridge/1.1"
    def log_message(self, fmt, *args):
        print("[forge-bridge] " + fmt % args)
    def allowed_origin(self):
        origin = self.headers.get("Origin")
        return not origin or origin in ALLOWED_ORIGINS
    def cors_headers(self):
        origin = self.headers.get("Origin")
        if origin and origin in ALLOWED_ORIGINS:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
    def reject_origin(self):
        if self.allowed_origin():
            return False
        self.send_json(403, {"ok": False, "error": "Origin is not allowed by the local CINEMAFORGE bridge"})
        return True
    def send_json(self, status, payload):
        raw = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.cors_headers()
        self.end_headers()
        self.wfile.write(raw)
    def do_OPTIONS(self):
        if self.reject_origin():
            return
        self.send_response(204)
        self.cors_headers()
        self.end_headers()
    def do_GET(self):
        if self.reject_origin():
            return
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/health":
            try:
                q = comfy_request("/queue")
                self.send_json(200, {"ok": True, "comfyui": "connected",
                    "queue_running": len(q.get("queue_running", [])),
                    "queue_pending": len(q.get("queue_pending", [])), "mode": "local-only"})
            except Exception as exc:
                self.send_json(503, {"ok": False, "comfyui": "offline",
                    "detail": str(exc)[:300], "mode": "local-only"})
            return
        match = re.fullmatch(r"/history/([A-Za-z0-9_-]+)", parsed.path)
        if match:
            try:
                self.send_json(200, {"ok": True, "history": comfy_request("/history/" + match.group(1))})
            except Exception as exc:
                self.send_json(502, {"ok": False, "error": str(exc)[:300]})
            return
        if parsed.path == "/output":
            p = urllib.parse.parse_qs(parsed.query)
            filename, subfolder = p.get("filename", [""])[0], p.get("subfolder", [""])[0]
            kind = p.get("type", ["output"])[0]
            if not filename or Path(filename).name != filename or kind not in {"output", "temp"} or not safe_subfolder(subfolder):
                self.send_json(400, {"ok": False, "error": "Invalid output reference"})
                return
            query = urllib.parse.urlencode({"filename": filename, "subfolder": subfolder, "type": kind})
            try:
                data = comfy_request("/view?" + query)
                self.send_response(200)
                self.send_header("Content-Type", "video/mp4" if filename.lower().endswith(".mp4") else "application/octet-stream")
                self.send_header("Content-Length", str(len(data)))
                self.cors_headers()
                self.end_headers()
                self.wfile.write(data)
            except Exception as exc:
                self.send_json(502, {"ok": False, "error": str(exc)[:300]})
            return
        self.send_json(404, {"ok": False, "error": "Not found"})
    def do_POST(self):
        if self.reject_origin():
            return
        if self.path != "/prompt":
            self.send_json(404, {"ok": False, "error": "Not found"})
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length <= 0 or length > MAX_BODY:
                self.send_json(413, {"ok": False, "error": "Request body missing or too large"})
                return
            body = json.loads(self.rfile.read(length))
            workflow = body.get("workflow") if isinstance(body, dict) else None
            if not isinstance(workflow, dict) or not workflow:
                self.send_json(400, {"ok": False, "error": "A ComfyUI API-format workflow JSON object is required"})
                return
            result = comfy_request("/prompt", "POST", {"prompt": workflow, "client_id": "cinemaforge-local"})
            self.send_json(200, {"ok": True, "prompt_id": result.get("prompt_id"), "number": result.get("number")})
        except urllib.error.HTTPError as exc:
            self.send_json(502, {"ok": False, "error": "ComfyUI rejected workflow",
                "detail": exc.read().decode("utf-8", "replace")[:1500]})
        except Exception as exc:
            self.send_json(400, {"ok": False, "error": str(exc)[:500]})

if __name__ == "__main__":
    print("CINEMAFORGE Local Forge Bridge — loopback only")
    print("Bridge: http://127.0.0.1:" + str(PORT))
    print("ComfyUI: " + COMFY_URL)
    print("Allowed browser origins: " + ", ".join(sorted(ALLOWED_ORIGINS)))
    ThreadingHTTPServer((HOST, PORT), Handler).serve_forever()
