"""Plans and prices (PAY-01).

- ``/plans``: what families can see: published plans, and the discounts everyone gets today.
- ``/admin/plans``: admins create plans, set prices and limits, publish or archive them.
- ``/admin/discounts``: percentages or amounts off, for everyone or by code.

No payment is taken anywhere here."""

import re

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session as DbSession

from .. import cms, plans
from ..db import get_session, utcnow
from ..ids import ulid
from ..models import Family, Plan, PlanDiscount
from ..schemas import DiscountIn, PlanIn, PlanOrderIn, PlanStatusIn
from .staff import Staff, staff

router = APIRouter()


@router.get("/plans")
def public_plans(db: DbSession = Depends(get_session)) -> dict:
    if not plans.ready(db):
        return {"plans": [], "discounts": []}
    today = utcnow().date()
    running = db.scalars(
        select(PlanDiscount).where(
            PlanDiscount.active,
            PlanDiscount.code.is_(None),  # codes are never sent out
            or_(PlanDiscount.starts_on.is_(None), PlanDiscount.starts_on <= today),
            or_(PlanDiscount.ends_on.is_(None), PlanDiscount.ends_on >= today),
        )
    )
    return {
        "plans": [plans.plan_out(p) for p in plans.all_plans(db) if p.status == "live"],
        "discounts": [plans.discount_out(d) for d in running],
    }


def admin(s: Staff = Depends(staff), db: DbSession = Depends(get_session)) -> Staff:
    s.need("plans")
    if not plans.ready(db):
        raise HTTPException(
            503,
            {"code": "migrate", "message": "Approve the database migration in GitHub Actions, then reload."},
        )
    return s


def refuse(why: str | None) -> None:
    if why:
        raise HTTPException(422, {"code": "plan", "message": why})


def discounts(db: DbSession) -> list[PlanDiscount]:
    return list(db.scalars(select(PlanDiscount).order_by(PlanDiscount.id.desc())))


def check(db: DbSession, p: Plan) -> None:
    """The plan itself, and that no discount would now make it free."""
    refuse(plans.plan_problem(p))
    for d in discounts(db):
        if plans.discount_problem(d, [p]) and plans.covers(d, p, d.period if d.period != "any" else "month"):
            refuse(plans.discount_problem(d, plans.all_plans(db)))


@router.get("/admin/plans")
def list_plans(s: Staff = Depends(admin), db: DbSession = Depends(get_session)) -> dict:
    on = dict(db.execute(select(Family.plan, func.count()).group_by(Family.plan)).all())
    return {
        "plans": [
            {**plans.plan_out(p), "families": on.get(p.id, 0), "keep": p.id in plans.KEEP}
            for p in plans.all_plans(db)
        ],
        "discounts": [plans.discount_out(d) for d in discounts(db)],
    }


def fill(p: Plan, body: PlanIn, s: Staff) -> None:
    for k, v in body.model_dump().items():
        setattr(p, k, v)
    p.updated_by, p.updated_at = s.email, utcnow()


@router.post("/admin/plans", status_code=201)
def add_plan(body: PlanIn, s: Staff = Depends(admin), db: DbSession = Depends(get_session)) -> dict:
    slug = re.sub(r"[^a-z0-9]+", "-", body.name.lower()).strip("-")[:26] or "plan"
    pid, n = slug, 2
    while db.get(Plan, pid):
        pid, n = f"{slug}-{n}", n + 1
    p = Plan(id=pid, status="draft", position=(db.scalar(select(func.max(Plan.position))) or 0) + 1)
    fill(p, body, s)
    refuse(plans.plan_problem(p))
    db.add(p)
    cms.log(db, s.email, "plan_add", pid, {"name": p.name})
    db.commit()
    return plans.plan_out(p)


@router.put("/admin/plans/order")
def order_plans(body: PlanOrderIn, s: Staff = Depends(admin), db: DbSession = Depends(get_session)) -> dict:
    rows = {p.id: p for p in plans.all_plans(db)}
    if sorted(body.ids) != sorted(rows):
        raise HTTPException(
            409, {"code": "order", "message": "The plans have changed. Reload and try again."}
        )
    for i, pid in enumerate(body.ids):
        rows[pid].position = i
    db.commit()
    return {"ids": body.ids}


def the_plan(db: DbSession, plan_id: str) -> Plan:
    p = db.get(Plan, plan_id)
    if not p:
        raise HTTPException(404, "Plan not found")
    return p


@router.put("/admin/plans/{plan_id}")
def save_plan(
    plan_id: str, body: PlanIn, s: Staff = Depends(admin), db: DbSession = Depends(get_session)
) -> dict:
    p = the_plan(db, plan_id)
    if body.audience != p.audience:
        refuse("A plan can't change who it's for. Make a new one.")
    before = {"prices": p.prices, "limits": p.limits}
    with db.no_autoflush:
        fill(p, body, s)
        check(db, p)
    changed = {k: {"from": v, "to": getattr(p, k)} for k, v in before.items() if v != getattr(p, k)}
    cms.log(db, s.email, "plan_save", plan_id, {"name": p.name, **changed})
    db.commit()
    return plans.plan_out(p)


@router.post("/admin/plans/{plan_id}/status")
def set_status(
    plan_id: str, body: PlanStatusIn, s: Staff = Depends(admin), db: DbSession = Depends(get_session)
) -> dict:
    p = the_plan(db, plan_id)
    with db.no_autoflush:
        p.status = body.status
        check(db, p)
        if p.free and p.status == "live":
            other = next(
                (x for x in plans.all_plans(db) if x.free and x.status == "live" and x is not p), None
            )
            refuse(f"{other.name} is already the free plan. Archive it first." if other else None)
    p.updated_by, p.updated_at = s.email, utcnow()
    cms.log(db, s.email, "plan_live" if p.status == "live" else "plan_archive", plan_id, {"name": p.name})
    db.commit()
    return plans.plan_out(p)


@router.delete("/admin/plans/{plan_id}", status_code=204)
def delete_plan(plan_id: str, s: Staff = Depends(admin), db: DbSession = Depends(get_session)) -> None:
    p = the_plan(db, plan_id)
    used = db.scalar(select(func.count()).select_from(Family).where(Family.plan == plan_id))
    if plan_id in plans.KEEP or used or p.status != "draft":
        raise HTTPException(
            409,
            {"code": "in_use", "message": "Only a draft no family is on can be deleted. Archive it instead."},
        )
    for d in discounts(db):
        if plan_id in d.plans:
            raise HTTPException(
                409, {"code": "in_use", "message": f"The discount {d.name} uses this plan. Change it first."}
            )
    cms.log(db, s.email, "plan_delete", plan_id, {"name": p.name})
    db.delete(p)
    db.commit()


def put_discount(db: DbSession, d: PlanDiscount, body: DiscountIn, s: Staff) -> dict:
    with db.no_autoflush:
        for k, v in body.model_dump().items():
            setattr(d, k, v)
        if d.kind == "percent":
            d.currency = None
        refuse(plans.discount_problem(d, plans.all_plans(db)))
        if d.code and any(x.code == d.code and x is not d for x in discounts(db)):
            refuse("Another discount already uses that code.")
    d.updated_by, d.updated_at = s.email, utcnow()
    db.add(d)
    cms.log(db, s.email, "discount_save", d.id, {"name": d.name, "active": d.active})
    db.commit()
    return plans.discount_out(d)


@router.post("/admin/discounts", status_code=201)
def add_discount(body: DiscountIn, s: Staff = Depends(admin), db: DbSession = Depends(get_session)) -> dict:
    return put_discount(db, PlanDiscount(id=ulid()), body, s)


@router.put("/admin/discounts/{discount_id}")
def save_discount(
    discount_id: str, body: DiscountIn, s: Staff = Depends(admin), db: DbSession = Depends(get_session)
) -> dict:
    d = db.get(PlanDiscount, discount_id)
    if not d:
        raise HTTPException(404, "Discount not found")
    return put_discount(db, d, body, s)


@router.delete("/admin/discounts/{discount_id}", status_code=204)
def delete_discount(
    discount_id: str, s: Staff = Depends(admin), db: DbSession = Depends(get_session)
) -> None:
    d = db.get(PlanDiscount, discount_id)
    if not d:
        raise HTTPException(404, "Discount not found")
    cms.log(db, s.email, "discount_delete", d.id, {"name": d.name})
    db.delete(d)
    db.commit()
