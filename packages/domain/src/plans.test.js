import { currencyFor, discountProblem, discountRuns, fromMinor, money, planProblem, priceNow, toMinor, yearSaving } from "./plans.js";

const plan = (over = {}) => ({
  id: "family", audience: "family", name: "Family", blurb: "", free: false, trial_days: 14, features: [], status: "live",
  prices: [{ currency: "KES", month: 59000, year: 490000 }, { currency: "USD", month: 499, year: null }],
  limits: { learners: 6, devices: 6, lessons: null, cards: null },
  ...over,
});
const room = (over = {}) => plan({ id: "classroom", audience: "classroom", name: "Classroom", trial_days: 0, limits: { teachers: 1, classes: null, students: 40 }, ...over });
const off = (over = {}) => ({ id: "d1", name: "Launch", code: null, kind: "percent", value: 20, currency: null, plans: [], period: "any", starts_on: null, ends_on: null, active: true, ...over });
const DAY = "2027-01-15";

test("PAY-01: money is typed, kept and shown without losing anything", () => {
  expect([toMinor("590", "KES"), toMinor("4,900.50", "KES"), toMinor("20 000", "UGX")]).toEqual([59000, 490050, 20000]);
  expect(["0", "", "-5", "abc", "1.234"].map((x) => toMinor(x, "KES"))).toEqual([null, null, null, null, null]);
  expect([money(490000, "KES"), money(499, "USD"), money(20000, "UGX")]).toEqual(["KSh 4,900", "$4.99", "USh 20,000"]);
  expect([fromMinor(490050, "KES"), fromMinor(null, "KES")]).toEqual(["4900.5", ""]);
});

test("PAY-01: families see their country's currency when there is a price in it", () => {
  expect(currencyFor([plan()], "ke")).toBe("KES");
  expect(currencyFor([plan()], "GB")).toBe("USD");
  expect(currencyFor([plan({ prices: [{ currency: "KES", month: 1, year: null }] })], "GB")).toBe("KES");
  expect(currencyFor([plan({ free: true, prices: [] })], "KE")).toBeNull();
});

test("PAY-01: the best running discount counts, codes don't show, and discounts never add up", () => {
  const p = plan();
  expect(priceNow(p, "KES", "year", [], DAY)).toEqual({ full: 490000, now: 490000, discount: null });
  expect(priceNow(p, "USD", "year", [], DAY)).toBeNull();
  const fixed = off({ id: "d2", kind: "amount", value: 200000, currency: "KES", period: "year" });
  expect(priceNow(p, "KES", "year", [off(), fixed], DAY).now).toBe(290000);
  expect(priceNow(p, "KES", "month", [off(), fixed], DAY).now).toBe(47200);
  expect(priceNow(p, "KES", "month", [off({ code: "FRIENDS" })], DAY).discount).toBeNull();
  expect(priceNow(p, "KES", "month", [off({ plans: ["classroom"] })], DAY).discount).toBeNull();
  expect(priceNow(p, "KES", "month", [off({ active: false })], DAY).discount).toBeNull();
  const jan = off({ starts_on: "2027-01-01", ends_on: DAY });
  expect([discountRuns(jan, DAY), discountRuns(jan, "2027-01-16"), discountRuns(jan, "2026-12-31")]).toEqual([true, false, false]);
  expect([yearSaving(p, "KES"), yearSaving(p, "USD")]).toEqual([30, 0]);
  expect(yearSaving(p, "KES", [off({ value: 50, period: "month" })], DAY)).toBe(0); // months are cheaper this week
});

test("free is for families only: a classroom plan always costs something", () => {
  expect(planProblem(plan({ free: true, prices: [], trial_days: 0 }), { live: true })).toBeNull();
  expect(planProblem(room({ free: true, prices: [] }))).toBe("classroomFree");
  expect(planProblem(room({ trial_days: 14 }))).toBe("classroomTrial");
  expect(planProblem(room({ prices: [{ currency: "KES", month: 0, year: null }] }))).toBe("price");
  expect(planProblem(room({ prices: [] }))).toBeNull(); // a draft can wait for its price
  expect(planProblem(room({ prices: [] }), { live: true })).toBe("noPrice");
  expect(discountProblem(off({ value: 100 }), [room()])).toBe("percent");
  expect(discountProblem(off({ kind: "amount", currency: "KES", value: 59000 }), [room()])).toBe("tooMuch");
  expect(discountProblem(off({ kind: "amount", currency: "KES", value: 59000, period: "year" }), [room()])).toBeNull();
});

test("plans and discounts are checked before they're saved", () => {
  expect(planProblem(plan({ name: " " }))).toBe("name");
  expect(planProblem(plan({ prices: [plan().prices[0], plan().prices[0]] }))).toBe("currencyTwice");
  expect(planProblem(plan({ limits: { learners: null, devices: 6 } }))).toBe("limit.learners");
  expect(planProblem(plan({ limits: { learners: 6, devices: 6, cards: 0 } }))).toBe("limit.cards");
  expect(discountProblem(off({ code: "ab" }), [])).toBe("code");
  expect(discountProblem(off({ code: "FRIENDS" }), [], [off({ id: "x", code: "FRIENDS" })])).toBe("codeTwice");
  expect(discountProblem(off({ starts_on: "2027-02-01", ends_on: "2027-01-01" }), [])).toBe("dates");
  expect(discountProblem(off({ kind: "amount", value: 100, currency: null }), [])).toBe("amount");
  expect(discountProblem(off(), [plan(), room()])).toBeNull();
});
