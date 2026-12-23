import hashlib
import hmac
import importlib.util
import os
import sys
import types
import unittest

TOKEN = "test-token-with-at-least-32-characters"
os.environ["MDV_DEBUG_TOKEN"] = TOKEN

# The auth helpers under test do not need the real server libraries.
aiohttp = types.ModuleType("aiohttp")
aiohttp.web = types.SimpleNamespace(
    json_response=lambda body, status=200: (status, body),
    Application=object,
    AppRunner=object,
    TCPSite=object,
)
sys.modules.setdefault("aiohttp", aiohttp)

websockets = types.ModuleType("websockets")
asyncio_server = types.ModuleType("websockets.asyncio.server")
asyncio_server.serve = lambda *args, **kwargs: None
exceptions = types.ModuleType("websockets.exceptions")


class ConnectionClosed(Exception):
    pass


exceptions.ConnectionClosed = ConnectionClosed
sys.modules.setdefault("websockets", websockets)
sys.modules.setdefault("websockets.asyncio", types.ModuleType("websockets.asyncio"))
sys.modules.setdefault("websockets.asyncio.server", asyncio_server)
sys.modules.setdefault("websockets.exceptions", exceptions)

spec = importlib.util.spec_from_file_location(
    "mdv_debug_server",
    os.path.join(os.path.dirname(__file__), "..", "tools", "mdv-debug-server.py"),
)
server = importlib.util.module_from_spec(spec)
spec.loader.exec_module(server)


class FakeRequest:
    def __init__(self, headers):
        self.headers = headers


class DebugServerAuthTest(unittest.TestCase):
    def test_proof_matches_extension_hmac(self):
        nonce = "ab" * 32
        extension_id = "a" * 32
        expected = hmac.new(
            TOKEN.encode(),
            f"client:{nonce}:{extension_id}".encode(),
            hashlib.sha256,
        ).hexdigest()
        self.assertEqual(server.proof("client", nonce, extension_id), expected)

    def test_extension_origin(self):
        self.assertEqual(
            server.extension_id_from_origin("chrome-extension://" + "a" * 32),
            "a" * 32,
        )
        self.assertIsNone(server.extension_id_from_origin("https://example.com"))
        self.assertIsNone(server.extension_id_from_origin("chrome-extension://xyz"))

    def test_http_requires_token_loopback_host_and_no_origin(self):
        good = FakeRequest({
            "Host": "127.0.0.1:8766",
            "Authorization": f"Bearer {TOKEN}",
        })
        self.assertTrue(server.http_authorized(good))

        for headers in (
            {"Host": "127.0.0.1:8766"},
            {"Host": "127.0.0.1:8766", "Authorization": "Bearer wrong"},
            {"Host": "evil.example:8766", "Authorization": f"Bearer {TOKEN}"},
            {
                "Host": "127.0.0.1:8766",
                "Authorization": f"Bearer {TOKEN}",
                "Origin": "https://evil.example",
            },
        ):
            self.assertFalse(server.http_authorized(FakeRequest(headers)))


if __name__ == "__main__":
    unittest.main()
