"use client";
import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import Typography from "@mui/material/Typography";
import { PLAN_LIMITS, money, priceNow, yearSaving } from "@trailbuddies/domain";
import { t } from "@trailbuddies/i18n";
import { colors } from "@/lib/tokens";
import Icon from "@/components/Icon";
import { Pill } from "@/components/builder/parts";

/** "Up to 6 learners", "Unlimited lessons you make". */
export function limitLines(plan) {
  return PLAN_LIMITS[plan.audience].map(({ key }) => {
    const n = plan.limits?.[key] ?? null;
    return n === null ? t(`pricing.limit.${key}.any`) : n === 1 ? t(`pricing.limit.${key}.one`) : t(`pricing.limit.${key}.n`, { n });
  });
}

/** What a discount takes off, e.g. "20% off" or "KSh 100 off". */
export const offText = (d) => t("pricing.off", { x: d.kind === "percent" ? `${d.value}%` : money(d.value, d.currency) });

/**
 * One plan as families see it (prototype P21): name, today's price, limits and what's in it.
 * Staff see the same card in /admin/plans, so what they check is what families get.
 * @param {{ plan: any, currency: string | null, period: "month" | "year", discounts?: any[], today: string, current?: boolean, tags?: import("react").ReactNode, children?: import("react").ReactNode }} props
 */
export default function PlanCard({ plan, currency, period, discounts = [], today, current = false, tags, children }) {
  const price = priceNow(plan, currency, period, discounts, today);
  const saving = period === "year" ? yearSaving(plan, currency, discounts, today) : 0;
  const other = !price && !plan.free && priceNow(plan, currency, period === "year" ? "month" : "year", discounts, today);
  const shown = price || other;
  const per = price ? period : period === "year" ? "month" : "year";
  return (
    <Card
      data-plan={plan.id}
      sx={{ p: 2.25, borderRadius: 4.5, display: "flex", flexDirection: "column", gap: 1, border: `2px solid ${current ? colors.leaf.main : colors.line}` }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
        <Typography component="h3" sx={{ fontWeight: 800, fontSize: 22, lineHeight: 1.2, overflowWrap: "anywhere" }}>
          {plan.name}
        </Typography>
        {current && <Pill>{t("pricing.yours")}</Pill>}
        {tags}
      </Box>
      {plan.blurb && <Typography sx={{ color: "text.secondary" }}>{plan.blurb}</Typography>}
      <Box data-testid="plan-price">
        {plan.free ? (
          <Typography sx={{ fontWeight: 800, fontSize: 20 }}>{t("pricing.nothing")}</Typography>
        ) : shown ? (
          <>
            <Typography sx={{ fontWeight: 800, fontSize: 20 }}>
              {shown.discount && (
                <Box component="s" sx={{ color: "text.secondary", fontWeight: 600, fontSize: 16, mr: 1 }} aria-label={t("pricing.was", { price: money(shown.full, currency) })}>
                  {money(shown.full, currency)}
                </Box>
              )}
              {t(`pricing.per.${per}`, { price: money(shown.now, currency) })}
            </Typography>
            <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap", mt: 0.5 }}>
              {shown.discount && (
                <Pill tone="sun">
                  {shown.discount.name}: {offText(shown.discount)}
                </Pill>
              )}
              {saving > 0 && <Pill tone="sky">{t("pricing.saveYear", { n: saving })}</Pill>}
            </Box>
          </>
        ) : (
          <Typography sx={{ color: "text.secondary", fontWeight: 700 }}>{t("pricing.noPrice")}</Typography>
        )}
        {plan.trial_days > 0 && <Typography sx={{ fontSize: 14, mt: 0.5 }}>{t("pricing.trial", { n: plan.trial_days })}</Typography>}
      </Box>
      <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, display: "flex", flexDirection: "column", gap: 0.75 }}>
        {[...limitLines(plan), ...plan.features].map((x, i) => (
          <Box component="li" key={i} sx={{ display: "flex", gap: 1, alignItems: "flex-start", overflowWrap: "anywhere" }}>
            <Box component="span" sx={{ color: colors.leaf.deep, flex: "none", lineHeight: 0, mt: "2px" }}>
              <Icon name="check" size={20} />
            </Box>
            <span>{x}</span>
          </Box>
        ))}
      </Box>
      {children}
    </Card>
  );
}
