"""Plans and prices (PAY-01): the rules of packages/domain/src/plans.js, and a family's limits.

A family's limits come from its plan once staff have published it; until then (or before
migration 0022 has run) the limits the app always had apply, so nothing changes by surprise."""

from weakref import WeakSet

from sqlalchemy import inspect, select
from sqlalchemy.orm import Session as DbSession

from .models import Plan, PlanDiscount

CURRENCIES = ("KES", "UGX", "TZS", "RWF", "NGN", "ZAR", "USD", "GBP", "EUR")
# (key, must have a number, most); None is "no limit" where a number isn't a must.
LIMITS = {
    "family": (
        ("learners", True, 20),
        ("devices", True, 20),
        ("lessons", False, 1000),
        ("cards", False, 10000),
    ),
    "classroom": (("teachers", True, 200), ("classes", False, 200), ("students", False, 5000)),
}
BUILT_IN = {"free": {"learners": 1, "devices": 2}, "family": {"learners": 6, "devices": 6}}
KEEP = ("free", "family")  # families are put on these by the code, so they can't be deleted
_ready: WeakSet = WeakSet()  # the engines whose tables have been seen


def ready(db: DbSession) -> bool:
    """Have the tables been made? A deploy can go live before its migration is approved."""
    bind = db.get_bind()
    if bind not in _ready and inspect(db.connection()).has_table("plans"):
        _ready.add(bind)
    return bind in _ready


def limit_for(db: DbSession, plan_id: str, key: str) -> int:
    row = db.get(Plan, plan_id) if ready(db) else None
    if row and row.status != "draft" and row.limits.get(key):
        return row.limits[key]
    return BUILT_IN.get(plan_id, BUILT_IN["free"])[key]


def plan_name(db: DbSession, plan_id: str) -> str:
    """The name staff gave a published plan; "Free" or "Family" until then."""
    row = db.get(Plan, plan_id) if ready(db) else None
    return row.name if row and row.status != "draft" else plan_id.capitalize()


def covers(d: PlanDiscount, plan: Plan, period: str) -> bool:
    return not plan.free and (not d.plans or plan.id in d.plans) and d.period in ("any", period)


def plan_problem(p: Plan) -> str | None:
    """Why this can't be saved (or, once published, shown), in words for staff."""
    if p.audience == "classroom" and p.free:
        return "Only a family plan can be free."
    if p.audience == "classroom" and p.trial_days:
        return "A classroom plan can't have a free trial."
    if p.free and (p.prices or p.trial_days):
        return "A free plan has no prices and no trial."
    if len({x["currency"] for x in p.prices}) != len(p.prices):
        return "Each currency can be used once."
    keys = {k for k, _, _ in LIMITS[p.audience]}
    if set(p.limits) - keys:
        return "That limit doesn't belong to this kind of plan."
    for key, must, most in LIMITS[p.audience]:
        n = p.limits.get(key)
        if (n is None and must) or (n is not None and not 1 <= n <= most):
            return f"Set a number from 1 to {most} for {key}."
    if p.status == "live" and not p.free and not any(x.get("month") or x.get("year") for x in p.prices):
        return "Add a price before families can see this plan."
    return None


def discount_problem(d: PlanDiscount, plans: list[Plan]) -> str | None:
    if d.kind == "percent" and not 1 <= d.value <= 90:
        return "A percentage is from 1 to 90."
    if d.kind == "amount" and not d.currency:
        return "Choose a currency for the amount."
    if d.starts_on and d.ends_on and d.ends_on < d.starts_on:
        return "The last day is before the first."
    if unknown := set(d.plans) - {p.id for p in plans}:
        return f"There is no plan called {sorted(unknown)[0]}."
    if d.kind == "amount":
        for p in plans:
            for x in p.prices:
                for period in ("month", "year"):
                    full = x.get(period)
                    if x["currency"] == d.currency and full and covers(d, p, period) and d.value >= full:
                        return f"That would make {p.name} free. Take off less than the price."
    return None


def all_plans(db: DbSession) -> list[Plan]:
    return list(db.scalars(select(Plan).order_by(Plan.position, Plan.id)))


def plan_out(p: Plan) -> dict:
    keys = ("id", "audience", "name", "blurb", "free", "prices", "trial_days", "limits", "features", "status")
    return {k: getattr(p, k) for k in keys}


def discount_out(d: PlanDiscount) -> dict:
    keys = ("id", "name", "code", "kind", "value", "currency", "plans", "period", "active")
    return {
        **{k: getattr(d, k) for k in keys},
        "starts_on": d.starts_on.isoformat() if d.starts_on else None,
        "ends_on": d.ends_on.isoformat() if d.ends_on else None,
    }
