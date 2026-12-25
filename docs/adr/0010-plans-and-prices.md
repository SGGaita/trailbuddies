# ADR 0010: plans, prices and discounts are data

**Status:** accepted, December 2026 (PAY-01)

- Staff with the admin role make plans at `/admin/plans`: who it is for (families or classrooms), prices by
  currency (month, year), a free trial, limits, and what is in it. A plan is a draft, published or archived.
- **Only a family plan can be free.** A classroom plan has no free option, no zero price and no trial, and no
  discount can take a price to nothing. The rules are in `packages/domain/src/plans.js` and again in
  `services/api/app/plans.py`; the database also refuses a free classroom plan.
- Prices are whole numbers of the currency's smallest unit. Discounts are a percentage (1 to 90) or an amount, for
  everyone or with a code. The best running one is used; they never add up. Codes are never sent to families.
- `families.plan` holds a plan id. Learner and device limits come from the plan once it is published; until then
  (and before migration 0022 has run) the limits in `app/plans.py` apply. Archiving keeps them for families on it.
- Lesson, card, teacher, class and student limits are saved and shown but not enforced yet (PAY-04, PAY-05, BLD-10).
- No payment is taken. `/family/plans` is behind the parent gate and has no buy button. Payments (PAY-02, PAY-03)
  wait until the business is registered.
