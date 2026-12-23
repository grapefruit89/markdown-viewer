#!/usr/bin/env python3
"""Native messaging host: open a local folder in the default file manager."""
import json
import os
import struct
import subprocess
import sys
import time


def read_message():
    raw = sys.stdin.buffer.read(4)
    if len(raw) < 4:
        return None
    length = struct.unpack("=I", raw)[0]
    if length <= 0 or length > 1024 * 1024:
        return None
    data = sys.stdin.buffer.read(length)
    try:
        return json.loads(data.decode("utf-8"))
    except Exception:
        return None


def send_message(obj):
    data = json.dumps(obj).encode("utf-8")
    sys.stdout.buffer.write(struct.pack("=I", len(data)) + data)
    sys.stdout.buffer.flush()


def main():
    msg = read_message()
    if not isinstance(msg, dict):
        send_message({"ok": False, "error": "invalid message"})
        return
    cmd = msg.get("cmd")
    if cmd == "ping":
        send_message({"ok": True, "pong": time.time()})
        return
    if cmd != "openFolder":
        send_message({"ok": False, "error": "unknown command"})
        return
    path = msg.get("path")
    if not isinstance(path, str) or not path or not os.path.isabs(path):
        send_message({"ok": False, "error": "invalid path"})
        return
    real = os.path.realpath(path)
    home = os.path.realpath(os.path.expanduser("~"))
    if not (real == home or real.startswith(home + os.sep)):
        send_message({"ok": False, "error": "path outside home"})
        return
    if os.path.isdir(real):
        target = real
    elif os.path.isfile(real):
        target = os.path.dirname(real)
    else:
        send_message({"ok": False, "error": "not found"})
        return
    try:
        subprocess.Popen(
            ["xdg-open", target],
            stdin=subprocess.DEVNULL,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            start_new_session=True,
        )
        send_message({"ok": True, "path": real})
    except Exception as exc:
        send_message({"ok": False, "error": str(exc)})


if __name__ == "__main__":
    main()
