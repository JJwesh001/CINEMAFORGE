#!/usr/bin/env python3
"""CINEMAFORGE local adapter for a ComfyUI process on this computer."""
from __future__ import annotations
import json, os, re, urllib.error, urllib.parse, urllib.request
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HOST = "127.0.0.1"
PORT = int(os.environ.get("FORGE_BRIDGE_PORT", "8765"))
COMFY_URL = os.environ.get("COMFY_URL", "http://127.0.0.1:8188").rstrip("/")
MAX_BODY = 8 * 1024 * 1024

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
    server_version = "CINEMAFORGE-Local-Bridge/1.0"
    def log_message(self, fmt, *args):
        print("[forge-bridge] " + fmt % args)
    def send_json(self, status, payload):
        raw = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()
        self.wfile.write(raw)
    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()
    def do_GET(self):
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
            if not filename or Path(filename).name != filename or kind not in {"output", "temp"}:
                self.send_json(400, {"ok": False, "error": "Invalid output reference"})
                return
            query = urllib.parse.urlencode({"filename": filename, "subfolder": subfolder, "type": kind})
            try:
                data = comfy_request("/view?" + query)
                self.send_response(200)
                self.send_header("Content-Type", "video/mp4" if filename.lower().endswith(".mp4") else "application/octet-stream")
                self.send_header("Content-Length", str(len(data)))
                self.send_header("Access-Control-Allow-Origin", "*")
                self.end_headers()
                self.wfile.write(data)
            except Exception as exc:
                self.send_json(502, {"ok": False, "error": str(exc)[:300]})
            return
        self.send_json(404, {"ok": False, "error": "Not found"})
    def do_POST(self):
        if self.path != "/prompt":
            self.send_json(404, {"ok": False, "error": "Not found"})
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length <= 0 or length > MAX_BODY:
                self.send_json(413, {"ok": False, "error": "Request body missing or too large"})
                return
            body = json.loads(self.rfile.read(length))
            workflow = body.get("workflow")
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
    ThreadingHTTPServer((HOST, PORT), Handler).serve_forever()
