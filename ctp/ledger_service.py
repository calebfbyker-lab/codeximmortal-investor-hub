"""CTP chat ledger: single-writer append service (stdlib only).

Agents submit only: agent_id, kind, task_id, body, and optional pr/check/result/transcript_hash.
The service assigns seq, ts, prev, hash, scope and from_role. Hash chain proves internal
consistency only; it is unsigned and unanchored.
"""
import hashlib, json, os, re, threading
from datetime import datetime, timezone

CTP = "0.1"
SCOPE = "city_runtime"
GENESIS = "0" * 64
MAX_BODY = 500
KIND_ROLE = {
    "task_assigned": "planner", "diff_proposed": "builder", "review_request": "builder",
    "check_result": "checker", "rejection": "checker", "approval": "human",
}
ALLOWED_FIELDS = {"agent_id", "kind", "task_id", "body", "pr", "check", "result", "transcript_hash"}
REQUIRED = {"agent_id", "kind", "task_id", "body"}
BLOCK = [re.compile(p, re.I) for p in [
    r"https?://", r"www\.", r"\w+\.(com|org|net|io|dev)\b",
    r"ignore (all |any )?(previous|prior) instructions", r"disregard .{0,30}instructions",
    r"system prompt", r"you are now",
    r"AKIA[0-9A-Z]{16}", r"gh[pousr]_[A-Za-z0-9]{20,}", r"sk-[A-Za-z0-9]{20,}",
    r"-----BEGIN [A-Z ]*PRIVATE KEY-----", r"(api[_-]?key|secret|password|token)\s*[:=]\s*\S+",
]]
HEX64 = re.compile(r"^[0-9a-f]{64}$")


class LedgerError(ValueError):
    pass


def canonical(msg):
    m = {k: v for k, v in msg.items() if k != "hash"}
    return json.dumps(m, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode()


def compute_hash(msg):
    return hashlib.sha256(canonical(msg)).hexdigest()


def verify_chain(messages):
    prev = GENESIS
    for i, m in enumerate(messages):
        if m.get("seq") != i + 1 or m.get("prev") != prev or m.get("hash") != compute_hash(m):
            return False, i
        prev = m["hash"]
    return True, None


def scan_body(body):
    if not isinstance(body, str) or not body.strip():
        raise LedgerError("body must be non-empty text")
    if len(body) > MAX_BODY:
        raise LedgerError("body exceeds %d characters" % MAX_BODY)
    for p in BLOCK:
        if p.search(body):
            raise LedgerError("body rejected by content scan")


class ChatLedger:
    def __init__(self, path, agents, humans, clock=None):
        """agents: {agent_id: role} for planner/builder/checker. humans: set of human ids."""
        for a, r in agents.items():
            if r not in ("planner", "builder", "checker"):
                raise LedgerError("agents may not hold role %r" % r)
        self.path, self.agents, self.humans = path, dict(agents), set(humans)
        self.clock = clock or (lambda: datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"))
        self._lock = threading.Lock()
        self.messages = []
        try:
            with open(path, encoding="utf-8") as f:
                data = json.load(f)
            if data.get("ctp") != CTP:
                raise LedgerError("unsupported ctp version")
            self.messages = data["messages"]
        except FileNotFoundError:
            pass
        ok, bad = verify_chain(self.messages)
        if not ok:
            raise LedgerError("existing chain invalid at index %s" % bad)

    def head(self):
        return self.messages[-1]["hash"] if self.messages else GENESIS

    def _task(self, task_id):
        return [m for m in self.messages if m["task_id"] == task_id]

    def _check_state(self, task_msgs):
        """Latest result per check since the latest diff_proposed."""
        last = {}
        idx = max((i for i, m in enumerate(task_msgs) if m["kind"] == "diff_proposed"), default=-1)
        for m in task_msgs[idx + 1:]:
            if m["kind"] == "check_result":
                last[m["check"]] = m["result"]
        return last

    def _validate_order(self, sub, role, tm):
        kinds = [m["kind"] for m in tm]
        k = sub["kind"]
        if k == "task_assigned":
            if tm:
                raise LedgerError("task already exists")
            return
        if "task_assigned" not in kinds:
            raise LedgerError("task has not been assigned")
        if "approval" in kinds:
            raise LedgerError("task already approved")
        if k == "diff_proposed":
            return
        if "diff_proposed" not in kinds:
            raise LedgerError("no diff proposed yet")
        state = self._check_state(tm)
        if k == "check_result":
            return
        if k == "review_request":
            if not state or any(v != "pass" for v in state.values()):
                raise LedgerError("review_request requires all checks passed")
            if not sub.get("pr"):
                raise LedgerError("review_request needs pr")
        elif k == "rejection":
            if not any(v == "fail" for v in state.values()):
                raise LedgerError("rejection requires a failed check")
        elif k == "approval":
            rr = [m for m in tm if m["kind"] == "review_request"]
            if not rr:
                raise LedgerError("approval requires review_request")
            if sub.get("pr") != rr[-1]["pr"]:
                raise LedgerError("approval pr does not match review_request")
            if tm[-1]["kind"] != "review_request":
                raise LedgerError("approval must follow the latest review_request")

    def append(self, sub):
        if not isinstance(sub, dict):
            raise LedgerError("submission must be an object")
        extra = set(sub) - ALLOWED_FIELDS
        if extra:
            raise LedgerError("forbidden fields: %s" % ",".join(sorted(extra)))
        miss = REQUIRED - set(sub)
        if miss:
            raise LedgerError("missing fields: %s" % ",".join(sorted(miss)))
        kind = sub["kind"]
        if kind not in KIND_ROLE:
            raise LedgerError("unknown kind")
        role = KIND_ROLE[kind]
        aid = sub["agent_id"]
        if role == "human":
            if aid not in self.humans:
                raise LedgerError("approval only from a registered human")
        else:
            if aid in self.humans or self.agents.get(aid) != role:
                raise LedgerError("agent %r may not send %s" % (aid, kind))
        if not isinstance(sub["task_id"], str) or not re.fullmatch(r"[A-Za-z0-9_-]{1,64}", sub["task_id"]):
            raise LedgerError("bad task_id")
        scan_body(sub["body"])
        if kind == "check_result":
            if sub.get("result") not in ("pass", "fail") or not sub.get("check"):
                raise LedgerError("check_result needs check and result pass|fail")
        elif "result" in sub or "check" in sub:
            raise LedgerError("check/result only on check_result")
        if kind in ("review_request", "approval") and not isinstance(sub.get("pr"), int):
            raise LedgerError("pr must be an integer")
        if kind not in ("review_request", "approval") and "pr" in sub:
            raise LedgerError("pr only on review_request/approval")
        th = sub.get("transcript_hash")
        if th is not None and not HEX64.match(str(th)):
            raise LedgerError("transcript_hash must be 64 hex chars")
        with self._lock:
            self._validate_order(sub, role, self._task(sub["task_id"]))
            msg = dict(sub)
            msg.update(seq=len(self.messages) + 1, ts=self.clock(), prev=self.head(),
                       scope=SCOPE, from_role=role)
            msg["hash"] = compute_hash(msg)
            self.messages.append(msg)
            self._save()
            return msg

    def _save(self):
        tmp = self.path + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump({"ctp": CTP, "messages": self.messages}, f, indent=2, sort_keys=True)
        os.replace(tmp, self.path)
