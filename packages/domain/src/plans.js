/**
 * PAY-01 Plans and prices, set by staff in /admin. Prices are whole numbers of the currency's
 * smallest unit (KSh 590 = 59000), so nothing is lost to rounding. The server checks the same
 * rules in services/api/app/plans.py.
 *
 * Only the family side has a free plan. Classroom plans always cost something: no zero price, no
 * free trial, and no discount that takes the price to nothing.
 */

/** @typedef {{ currency: string, month: number | null, year: number | null }} Price */
/**
 * @typedef {object} Plan
 * @property {string} id
 * @property {"family" | "classroom"} audience
 * @property {string} name
 * @property {string} blurb
 * @property {boolean} free
 * @property {Price[]} prices
 * @property {number} trial_days
 * @property {Record<string, number | null>} limits null = no limit
 * @property {string[]} features
 * @property {"draft" | "live" | "archived"} status
 */
/**
 * @typedef {object} Discount
 * @property {string} id
 * @property {string} name
 * @property {string | null} [code] null = everyone gets it, shown on the plans page
 * @property {"percent" | "amount"} kind
 * @property {number} value percent, or an amount in the currency's smallest unit
 * @property {string | null} [currency] for an amount
 * @property {string[]} plans plan ids; empty = every paid plan
 * @property {"any" | "month" | "year"} period
 * @property {string | null} [starts_on] YYYY-MM-DD @property {string | null} [ends_on] last day, included
 * @property {boolean} active
 */

/** Currencies staff can price in, with their symbol and how many decimals they use. */
export const CURRENCIES = {
  KES: { symbol: "KSh ", decimals: 2 },
  UGX: { symbol: "USh ", decimals: 0 },
  TZS: { symbol: "TSh ", decimals: 2 },
  RWF: { symbol: "FRw ", decimals: 0 },
  NGN: { symbol: "₦", decimals: 2 },
  ZAR: { symbol: "R ", decimals: 2 },
  USD: { symbol: "$", decimals: 2 },
  GBP: { symbol: "£", decimals: 2 },
  EUR: { symbol: "€", decimals: 2 },
};
const COUNTRY = { KE: "KES", UG: "UGX", TZ: "TZS", RW: "RWF", NG: "NGN", ZA: "ZAR", US: "USD", GB: "GBP", IE: "EUR", DE: "EUR", FR: "EUR", ES: "EUR", IT: "EUR", NL: "EUR" };

/** The limits each kind of plan sets. `must` ones always have a number; the others can be unlimited. */
export const PLAN_LIMITS = {
  family: [
    { key: "learners", must: true, max: 20 },
    { key: "devices", must: true, max: 20 },
    { key: "lessons", must: false, max: 1000 },
    { key: "cards", must: false, max: 10000 },
  ],
  classroom: [
    { key: "teachers", must: true, max: 200 },
    { key: "classes", must: false, max: 200 },
    { key: "students", must: false, max: 5000 },
  ],
};
export const PLAN_RULES = { name: 30, blurb: 120, feature: 80, features: 10, trial: 60, percent: 90 };

const factor = (currency) => 10 ** (CURRENCIES[currency]?.decimals ?? 2);

/** "590" or "4,900.50" as smallest units; null when it isn't an amount above zero. @param {string | number} text @param {string} currency */
export function toMinor(text, currency) {
  const s = String(text ?? "").replace(/[\s,]/g, "");
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(s)) return null;
  const n = Math.round(Number(s) * factor(currency));
  return n > 0 ? n : null;
}

/** Smallest units back to what's typed in a price box. @param {number | null | undefined} minor @param {string} currency */
export const fromMinor = (minor, currency) => (minor ? String(minor / factor(currency)) : "");

/** "KSh 4,900", with decimals only when there are some. @param {number} minor @param {string} currency */
export function money(minor, currency) {
  const n = minor / factor(currency);
  const digits = Number.isInteger(n) ? 0 : 2;
  return `${CURRENCIES[currency]?.symbol ?? `${currency} `}${n.toLocaleString("en-GB", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

/** The currency to show a family: their country's if any plan has it, else dollars, else the first there is. @param {Plan[]} plans @param {string} [country] */
export function currencyFor(plans, country) {
  const have = [...new Set(plans.flatMap((p) => p.prices.map((x) => x.currency)))];
  return [COUNTRY[String(country || "").toUpperCase()], "USD"].find((c) => c && have.includes(c)) || have[0] || null;
}

/** Is this discount running on this day? @param {Discount} d @param {string} today YYYY-MM-DD */
export const discountRuns = (d, today) => d.active && (!d.starts_on || d.starts_on <= today) && (!d.ends_on || today <= d.ends_on);

/** Does a discount cover this plan and period? @param {Discount} d @param {Plan} plan @param {"month" | "year"} period */
const covers = (d, plan, period) => !plan.free && (!d.plans.length || d.plans.includes(plan.id)) && (d.period === "any" || d.period === period);

/** @param {number} full @param {Discount} d @param {string} currency */
const cut = (full, d, currency) => (d.kind === "percent" ? Math.round((full * (100 - d.value)) / 100) : d.currency === currency ? full - d.value : full);

/**
 * What a plan costs today: the price, and the best running discount everyone gets (they don't add
 * up). Null when the plan has no price for that currency and period.
 * @param {Plan} plan @param {string | null} currency @param {"month" | "year"} period
 * @param {Discount[]} [discounts] @param {string} [today]
 * @returns {null | { full: number, now: number, discount: Discount | null }}
 */
export function priceNow(plan, currency, period, discounts = [], today = "") {
  const full = plan.prices.find((x) => x.currency === currency)?.[period];
  if (!full) return null;
  let best = { full, now: full, discount: /** @type {Discount | null} */ (null) };
  for (const d of discounts) {
    if (d.code || !discountRuns(d, today) || !covers(d, plan, period)) continue;
    const now = cut(full, d, currency);
    if (now > 0 && now < best.now) best = { full, now, discount: d };
  }
  return best;
}

/**
 * How much cheaper a year is than 12 months at today's prices, in whole percent (0 when it isn't).
 * @param {Plan} plan @param {string | null} currency @param {Discount[]} [discounts] @param {string} [today]
 */
export function yearSaving(plan, currency, discounts = [], today = "") {
  const month = priceNow(plan, currency, "month", discounts, today);
  const year = priceNow(plan, currency, "year", discounts, today);
  return month && year ? Math.max(0, Math.floor(100 - (100 * year.now) / (12 * month.now))) : 0;
}

/**
 * What stops a plan being saved or shown to families, as a wording key.
 * @param {Plan} plan @param {{ live?: boolean }} [opts] live: also what a plan needs before families see it
 * @returns {string | null}
 */
export function planProblem(plan, { live = false } = {}) {
  if (!plan.name?.trim()) return "name";
  if (plan.audience === "classroom" && plan.free) return "classroomFree";
  if (plan.audience === "classroom" && plan.trial_days) return "classroomTrial";
  if (new Set(plan.prices.map((p) => p.currency)).size !== plan.prices.length) return "currencyTwice";
  if (plan.prices.some((p) => [p.month, p.year].some((n) => n !== null && !(Number.isInteger(n) && n > 0)))) return "price";
  for (const l of PLAN_LIMITS[plan.audience] || []) {
    const n = plan.limits?.[l.key] ?? null;
    if (n === null ? l.must : !(Number.isInteger(n) && n >= 1 && n <= l.max)) return `limit.${l.key}`;
  }
  if (live && !plan.free && !plan.prices.some((p) => p.month || p.year)) return "noPrice";
  return null;
}

/**
 * What stops a discount being saved. An amount must leave something to pay on every price it
 * covers, so no discount can make a plan free.
 * @param {Discount} d @param {Plan[]} plans @param {Discount[]} [others]
 * @returns {string | null}
 */
export function discountProblem(d, plans, others = []) {
  if (!d.name?.trim()) return "name";
  if (d.code && !/^[A-Z0-9-]{3,20}$/.test(d.code)) return "code";
  if (d.code && others.some((o) => o.id !== d.id && o.code === d.code)) return "codeTwice";
  if (d.kind === "percent" && !(Number.isInteger(d.value) && d.value >= 1 && d.value <= PLAN_RULES.percent)) return "percent";
  if (d.kind === "amount" && !(d.currency && Number.isInteger(d.value) && d.value > 0)) return "amount";
  if (d.starts_on && d.ends_on && d.ends_on < d.starts_on) return "dates";
  if (d.kind === "amount")
    for (const plan of plans)
      for (const period of /** @type {const} */ (["month", "year"])) {
        const full = plan.prices.find((x) => x.currency === d.currency)?.[period];
        if (full && covers(d, plan, period) && full - d.value <= 0) return "tooMuch";
      }
  return null;
}
