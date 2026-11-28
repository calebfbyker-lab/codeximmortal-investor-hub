"""Synthetic event generator. No real data, users, or systems."""
import random
from dataclasses import dataclass, field


@dataclass
class Event:
    id: str
    kind: str          # login | download | role_change | dependency
    actor: str
    detail: dict = field(default_factory=dict)


def generate(seed=7, baseline=24):
    rng = random.Random(seed)
    users = ["user_a", "user_b", "user_c", "user_d"]
    events = []
    for i in range(baseline):
        u = rng.choice(users)
        k = rng.choice(["login", "download", "login", "dependency"])
        if k == "login":
            d = {"hour": rng.randint(8, 18)}
        elif k == "download":
            d = {"mb": rng.randint(5, 80)}
        else:
            d = {"package": f"pkg_{rng.randint(1, 5)}", "hash_ok": True}
        events.append(Event(f"E{i:03d}", k, u, d))
    # Planted scenarios (clearly synthetic)
    events.append(Event("E900", "login", "user_c", {"hour": 3}))
    events.append(Event("E901", "download", "user_c", {"mb": 4200}))
    events.append(Event("E902", "role_change", "user_c", {"new_role": "key_admin"}))
    events.append(Event("E903", "dependency", "build_bot", {"package": "pkg_3", "hash_ok": False}))
    return events
