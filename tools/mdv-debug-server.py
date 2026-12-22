#!/usr/bin/env python3
"""Local debug bridge for the Markdown Viewer extension.

- WebSocket endpoint for the extension service worker: ws://127.0.0.1:8765/mdv
- HTTP control API for the agent:                  http://127.0.0.1:8766/
"""
import asyncio
import json
import time
from collections import deque

from aiohttp import web
from websockets.asyncio.server import serve
from websockets.exceptions import ConnectionClosed

WS_HOST = "127.0.0.1"
WS_PORT = 8765
HTTP_HOST = "127.0.0.1"
HTTP_PORT = 8766

ext_ws = None
ext_info = {}
ext_connected_at = None
logs = deque(maxlen=1000)
pending = {}
next_id = 1


async def ws_handler(ws):
    global ext_ws, ext_connected_at
    ext_ws = ws
    ext_connected_at = time.time()
    print(f"[ws] extension connected from {ws.remote_address}", flush=True)
    try:
        async for raw in ws:
            try:
                msg = json.loads(raw)
            except Exception:
                continue
            mtype = msg.get("type")
            if mtype == "log":
                entry = msg.get("entry") or {}
                logs.append(entry)
                print(f"[log] {entry.get('level')} {entry.get('source')}: {entry.get('message')}", flush=True)
            elif mtype == "hello":
                ext_info.clear()
                ext_info.update({
                    "version": msg.get("version"),
                    "extensionId": msg.get("extensionId"),
                })
                print(f"[ws] hello {ext_info}", flush=True)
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
    req_id = next_id
    next_id += 1
    loop = asyncio.get_running_loop()
    fut = loop.create_future()
    pending[req_id] = fut
    await ext_ws.send(json.dumps({"id": req_id, "cmd": cmd, "args": args or {}}))
    try:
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
    app = web.Application()
    app.router.add_get("/status", http_status)
    app.router.add_get("/logs", http_logs)
    app.router.add_post("/rpc", http_rpc)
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
