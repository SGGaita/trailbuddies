"use client";
import { useEffect, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { currencyFor } from "@trailbuddies/domain";
import { t } from "@trailbuddies/i18n";
import { api } from "@/lib/account";
import { useFamily, useHydrated } from "@/lib/store";
import FamilyShell from "@/components/shell/FamilyShell";
import Loading from "@/components/Loading";
import PeriodPicker from "@/components/plans/PeriodPicker";
import PlanCard from "@/components/plans/PlanCard";

/**
 * P21 Plans (PAY-01), behind the parent gate: the family plans staff published, with today's
 * prices and the family's own plan marked. Nothing can be bought yet, and it says so.
 */
export default function FamilyPlans() {
  const ready = useHydrated();
  const family = useFamily((s) => s.family);
  const [data, setData] = useState(/** @type {any} */ (null));
  const [failed, setFailed] = useState(false);
  const [period, setPeriod] = useState(/** @type {"month" | "year"} */ ("year"));

  useEffect(() => {
    let live = true;
    api.plans().then(
      (d) => live && setData(d),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, []);

  if (!ready) return <Loading />;
  const plans = (data?.plans || []).filter((p) => p.audience === "family");
  const currency = currencyFor(plans, family?.country);
  const today = new Date().toISOString().slice(0, 10); // the server's day, so both agree on discounts
  return (
    <FamilyShell title={t("pricing.title")} sub={t("pricing.now", { plan: family?.plan || "Family" })} back="/family/settings" active="/family/settings" family={family} wide>
      {failed ? (
        <Alert severity="warning">{t("pricing.failed")}</Alert>
      ) : !data ? (
        <Typography>{t("staff.loading")}</Typography>
      ) : !plans.length ? (
        <Alert severity="info">{t("pricing.none")}</Alert>
      ) : (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <Alert severity="info">{t("pricing.notYet")}</Alert>
          {currency && <PeriodPicker value={period} onChange={setPeriod} />}
          <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 300px), 1fr))", alignItems: "start" }}>
            {plans.map((p) => (
              <PlanCard key={p.id} plan={p} currency={currency} period={period} discounts={data.discounts} today={today} current={p.id === (family?.plan_id || "family")} />
            ))}
          </Box>
          <Typography sx={{ color: "text.secondary", fontSize: 14 }}>{t("pricing.schools")}</Typography>
        </Box>
      )}
    </FamilyShell>
  );
}
