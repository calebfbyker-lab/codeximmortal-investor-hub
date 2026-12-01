"""Local HTTP front for ChatLedger (stdlib only). Not A2A.

Binds 127.0.0.1 only. Identity comes from a per-role bearer token, never from the request body.
The ledger stays unsigned and unanchored. Run:
  CTP_TOKEN_PLANNER=... CTP_TOKEN_BUILDER=... CTP_TOKEN_CHECKER=... CTP_TOKEN_HUMAN=... \
  python ctp/ledger_http.py
Each token must be 16+ characters and distinct. Optional: CTP_CHAT_PATH, CTP_PORT (default 8765).
"""
import hmac, json, os, sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ledger_service as L

MAX_REQ = 4096
TOKEN_ENV = {"CTP_TOKEN_PLANNER": "planner-1", "CTP_TOKEN_BUILDER": "builder-1",
             "CTP_TOKEN_CHECKER": "checker-1", "CTP_TOKEN_HUMAN": "human"}
AGENTS = {"planner-1": "planner", "builder-1": "builder", "checker-1": "checker"}


def load_tokens(env):
    toks = {}
    for k, who in TOKEN_ENV.items():
        v = env.get(k, "")
        if len(v) < 16:
            raise SystemExit("%s must be set to 16+ characters" % k)
        if v in toks:
            raise SystemExit("tokens must be distinct")
        toks[v] = who
    return toks


def make_server(ledger, tokens, port=0):
    """tokens: {token: agent_id or human id}."""
    class H(BaseHTTPRequestHandler):
        server_version = "ctp-local"

        def log_message(self, *a):
            pass

        def _send(self, code, obj):
            b = json.dumps(obj).encode()
            self.send_response(code)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(b)))
            self.end_headers()
            self.wfile.write(b)

        def _who(self):
            h = self.headers.get("Authorization", "")
            if not h.startswith("Bearer "):
                return None
            for known, who in tokens.items():
                if hmac.compare_digest(known.encode(), h[7:].encode()):
                    return who
            return None

        def do_GET(self):
            if self._who() is None:
                return self._send(401, {"error": "unauthorized"})
            p = self.path.split("?")[0]
            if p == "/ledger/head":
                return self._send(200, {"head": ledger.head(), "count": len(ledger.messages),
                                        "signed": False, "anchored": False})
            if p == "/ledger/messages":
                return self._send(200, {"ctp": L.CTP, "messages": ledger.messages})
            self._send(404, {"error": "not found"})

        def do_POST(self):
            who = self._who()
            if who is None:
                return self._send(401, {"error": "unauthorized"})
            if self.path != "/ledger/messages":
                return self._send(404, {"error": "not found"})
            try:
                n = int(self.headers.get("Content-Length", "0"))
            except ValueError:
                return self._send(400, {"error": "bad length"})
            if n <= 0 or n > MAX_REQ:
                return self._send(413, {"error": "body size"})
            try:
                sub = json.loads(self.rfile.read(n))
            except ValueError:
                return self._send(400, {"error": "bad json"})
            if not isinstance(sub, dict):
                return self._send(400, {"error": "object required"})
            sub["agent_id"] = who
            try:
                m = ledger.append(sub)
            except L.LedgerError as e:
                return self._send(422, {"error": str(e)})
            except Exception:
                return self._send(500, {"error": "internal error"})
            self._send(201, {"message": m})

    return ThreadingHTTPServer(("127.0.0.1", port), H)


if __name__ == "__main__":
    led = L.ChatLedger(os.environ.get("CTP_CHAT_PATH", "city-chat.json"), AGENTS, {"human"})
    srv = make_server(led, load_tokens(os.environ), int(os.environ.get("CTP_PORT", "8765")))
    print("ctp ledger on http://127.0.0.1:%d (unsigned, unanchored)" % srv.server_address[1])
    srv.serve_forever()
