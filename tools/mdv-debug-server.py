#!/usr/bin/env python3
"""Local debug bridge for the Markdown Viewer extension.

Security model (see tools/README.md for setup):

- The server refuses to start without a random token in the
  ``MDV_DEBUG_TOKEN`` environment variable (at least 32 characters).
- WebSocket endpoint for the extension service worker:
  ``ws://127.0.0.1:8765/mdv``. Only a ``chrome-extension://`` origin is
  accepted, and both sides prove knowledge of the token via an
  HMAC-SHA256 challenge/response; the token itself is never sent.
- HTTP control API for the local agent: ``http://127.0.0.1:8766/``.
  Every request needs ``Authorization: Bearer <token>``, a loopback
  ``Host`` header, and no browser ``Origin`` header.
"""
import asyncio
import hashlib
import hmac
import json
import os
import re
import secrets
import sys
import time
from collections import deque

from aiohttp import web
from websockets.asyncio.server import serve
from websockets.exceptions import ConnectionClosed

WS_HOST = "127.0.0.1"
WS_PORT = 8765
HTTP_HOST = "127.0.0.1"
HTTP_PORT = 8766
TOKEN = os.environ.get("MDV_DEBUG_TOKEN", "")

ext_ws = None
ext_info = {}
ext_connected_at = None
logs = deque(maxlen=1000)
pending = {}
next_id = 1

_EXTENSION_ORIGIN_RE = re.compile(r"^chrome-extension://([a-p]{32})$")
_ALLOWED_HOSTS = {
    f"127.0.0.1:{HTTP_PORT}",
    f"localhost:{HTTP_PORT}",
    f"[::1]:{HTTP_PORT}",
}


def proof(label, nonce, extension_id, token=TOKEN):
    message = f"{label}:{nonce}:{extension_id}".encode("utf-8")
    return hmac.new(token.encode("utf-8"), message, hashlib.sha256).hexdigest()


def extension_id_from_origin(origin):
    match = _EXTENSION_ORIGIN_RE.match(origin or "")
    return match.group(1) if match else None


def http_authorized(request):
    """Loopback Host, no browser Origin, valid bearer token."""
    if request.headers.get("Host", "") not in _ALLOWED_HOSTS:
        return False
    # Browsers always send Origin on POST; the local agent does not.
    # Rejecting any Origin blocks blind cross-site requests and
    # DNS-rebinding pages even before the token check.
    if request.headers.get("Origin"):
        return False
    auth = request.headers.get("Authorization", "")
    presented = auth[7:] if auth.startswith("Bearer ") else ""
    if not presented:
        presented = request.headers.get("X-MDV-Debug-Token", "")
    return bool(presented) and hmac.compare_digest(presented, TOKEN)


def require_auth(handler):
    async def wrapped(request):
        if not http_authorized(request):
            return web.json_response(
                {"ok": False, "error": "unauthorized"}, status=401)
        return await handler(request)

    return wrapped


async def ws_handler(ws):
    global ext_ws, ext_connected_at
    path = ws.request.path if ws.request else ""
    origin = ws.request.headers.get("Origin", "") if ws.request else ""
    extension_id = extension_id_from_origin(origin)
    if path != "/mdv" or not extension_id:
        await ws.close(code=1008, reason="forbidden")
        return

    nonce = secrets.token_hex(32)
    try:
        await ws.send(json.dumps({"type": "auth-challenge", "nonce": nonce}))
        raw = await asyncio.wait_for(ws.recv(), timeout=5)
        hello = json.loads(raw)
    except Exception:
        await ws.close(code=1008, reason="authentication failed")
        return

    expected = proof("client", nonce, extension_id)
    if (
        not isinstance(hello, dict)
        or hello.get("type") != "hello"
        or hello.get("extensionId") != extension_id
        or not hmac.compare_digest(str(hello.get("proof", "")), expected)
    ):
        await ws.close(code=1008, reason="authentication failed")
        return

    await ws.send(json.dumps({
        "type": "auth-ok",
        "proof": proof("server", nonce, extension_id),
    }))

    previous = ext_ws
    ext_ws = ws
    ext_connected_at = time.time()
    ext_info.clear()
    ext_info.update({
        "version": hello.get("version"),
        "extensionId": extension_id,
    })
    print(f"[ws] extension authenticated from {ws.remote_address}", flush=True)
    if previous is not None and previous is not ws:
        try:
            await previous.close(code=1000, reason="replaced")
        except Exception:
            pass
    try:
        async for raw in ws:
            try:
                msg = json.loads(raw)
            except Exception:
                continue
            if not isinstance(msg, dict):
                continue
            mtype = msg.get("type")
            if mtype == "log":
                entry = msg.get("entry") or {}
                logs.append(entry)
                print(f"[log] {entry.get('level')} {entry.get('source')}: {entry.get('message')}", flush=True)
            elif "id" in msg:
                fut = pending.pop(msg.get("id"), None)
                if fut and not fut.done():
                    fut.set_result(msg)
    except ConnectionClosed:
        pass
    finally:
        if ext_ws is ws:
            ext_ws = None
        print("[ws] extension disconnected", flush=True)


async def rpc(cmd, args=None, timeout=10.0):
    global next_id
    if ext_ws is None:
        raise RuntimeError("extension not connected")
    timeout = min(max(float(timeout), 0.1), 60.0)
    req_id = next_id
    next_id += 1
    loop = asyncio.get_running_loop()
    fut = loop.create_future()
    pending[req_id] = fut
    try:
        await ext_ws.send(json.dumps({"id": req_id, "cmd": cmd, "args": args or {}}))
        return await asyncio.wait_for(fut, timeout=timeout)
    finally:
        pending.pop(req_id, None)


async def http_status(request):
    return web.json_response({
        "connected": ext_ws is not None,
        "connectedAt": ext_connected_at,
        "info": ext_info,
        "logCount": len(logs),
        "lastLogs": list(logs)[-20:],
    })


async def http_logs(request):
    try:
        limit = int(request.query.get("limit", "100"))
    except ValueError:
        limit = 100
    limit = min(max(limit, 1), 1000)
    return web.json_response({"logs": list(logs)[-limit:]})


async def http_rpc(request):
    try:
        body = await request.json()
        cmd = body["cmd"]
        args = body.get("args") or {}
        timeout = float(body.get("timeout", 10))
        res = await rpc(cmd, args, timeout)
        return web.json_response(res)
    except Exception as exc:
        return web.json_response({"ok": False, "error": str(exc)}, status=400)


async def main():
    if len(TOKEN) < 32:
        print(
            "MDV_DEBUG_TOKEN is missing or shorter than 32 characters.\n"
            "Generate one, e.g.:\n"
            "  export MDV_DEBUG_TOKEN=\"$(python3 -c "
            "'import secrets; print(secrets.token_urlsafe(32))')\"\n"
            "See tools/README.md for the full setup.",
            file=sys.stderr,
        )
        raise SystemExit(2)
    app = web.Application()
    app.router.add_get("/status", require_auth(http_status))
    app.router.add_get("/logs", require_auth(http_logs))
    app.router.add_post("/rpc", require_auth(http_rpc))
    runner = web.AppRunner(app)
    await runner.setup()
    site = web.TCPSite(runner, HTTP_HOST, HTTP_PORT)
    await site.start()
    print(f"[http] control API on http://{HTTP_HOST}:{HTTP_PORT}", flush=True)
    async with serve(ws_handler, WS_HOST, WS_PORT):
        print(f"[ws] listening on ws://{WS_HOST}:{WS_PORT}/mdv", flush=True)
        await asyncio.Future()


if __name__ == "__main__":
    asyncio.run(main())
