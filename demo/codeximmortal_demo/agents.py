"""Demo agents. Agents observe, score, recommend, record. They never self-authorize."""
from dataclasses import dataclass

RESTRICTED_DOMAINS = {"CRYPTO_KEY", "PAYMENTS"}


@dataclass
class Finding:
    event_id: str
    actor: str
    category: str
    score: float
    reasons: list


class Sentinel:
    """Scores events with transparent rules (a heuristic, not a trained model)."""
    name = "SENTINEL"

    def analyze(self, events):
        findings = []
        for e in events:
            score, reasons, cat = 0.0, [], None
            if e.kind == "login" and (e.detail["hour"] < 6 or e.detail["hour"] > 21):
                score += 0.35; reasons.append("off-hours login"); cat = "insider"
            if e.kind == "download" and e.detail["mb"] > 1000:
                score += 0.45; reasons.append("bulk download"); cat = "insider"
            if e.kind == "role_change" and e.detail["new_role"] == "key_admin":
                score += 0.4; reasons.append("privileged role granted"); cat = "insider"
            if e.kind == "dependency" and not e.detail["hash_ok"]:
                score += 0.7; reasons.append("dependency hash mismatch"); cat = "supply_chain"
            if score >= 0.3:
                findings.append(Finding(e.id, e.actor, cat, round(score, 2), reasons))
        return findings


@dataclass
class Action:
    id: str
    playbook: str
    target: str
    domain: str
    requires_human: bool
    rationale: str


class Strategist:
    """Maps findings to proposed playbook actions. Proposes only."""
    name = "STRATEGIST"

    def plan(self, findings):
        actions = []
        by_actor = {}
        for f in findings:
            by_actor.setdefault((f.actor, f.category), []).append(f)
        for n, ((actor, cat), fs) in enumerate(sorted(by_actor.items())):
            total = round(min(1.0, sum(f.score for f in fs)), 2)
            if cat == "insider" and total >= 0.8:
                domain = "CRYPTO_KEY" if any("privileged" in r for f in fs for r in f.reasons) else "ACCESS"
                actions.append(Action(f"A{n}", "trust-purge", actor, domain,
                                      domain in RESTRICTED_DOMAINS,
                                      f"{len(fs)} correlated insider signals, combined score {total}"))
            elif cat == "supply_chain":
                actions.append(Action(f"A{n}", "quarantine-package", actor, "BUILD",
                                      False, f"integrity failure, combined score {total}"))
            else:
                actions.append(Action(f"A{n}", "review", actor, "ACCESS", False,
                                      f"low combined score {total}"))
        return actions


class Executor:
    """Simulates execution. Restricted actions stay PENDING_HUMAN without approval."""
    name = "EXECUTOR"

    def run(self, action, approved_ids):
        if action.requires_human and action.id not in approved_ids:
            return "PENDING_HUMAN"
        return "SIMULATED_EXECUTED"   # no real side effects exist in this demo
