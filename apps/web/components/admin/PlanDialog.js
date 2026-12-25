"use client";
import { useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { CURRENCIES, PLAN_LIMITS, PLAN_RULES, fromMinor, planProblem, toMinor } from "@trailbuddies/domain";
import { t } from "@trailbuddies/i18n";
import { ChoiceChip, Field, inputSx } from "@/components/builder/parts";
import StaffDialog, { DialogSection } from "./StaffDialog";

const row = (currency, p) => ({ currency, month: fromMinor(p?.month, currency), year: fromMinor(p?.year, currency) });
const START = { family: { learners: "6", devices: "6" }, classroom: { teachers: "1" } };

/** The form's text as a plan; a price that isn't a number becomes 0, which the rules refuse. */
function toPlan(f, plan) {
  const cash = (text, currency) => (text.trim() ? (toMinor(text, currency) ?? 0) : null);
  return {
    id: plan?.id || "",
    status: plan?.status || "draft",
    audience: f.audience,
    name: f.name.trim(),
    blurb: f.blurb.trim(),
    free: f.free,
    prices: f.free ? [] : f.prices.map((p) => ({ currency: p.currency, month: cash(p.month, p.currency), year: cash(p.year, p.currency) })).filter((p) => p.month !== null || p.year !== null),
    trial_days: f.free || f.audience === "classroom" ? 0 : Number(f.trial) || 0,
    limits: Object.fromEntries(PLAN_LIMITS[f.audience].map(({ key }) => [key, (f.limits[key] || "").trim() ? Number(f.limits[key]) : null])),
    features: f.features.split("\n").map((x) => x.trim()).filter(Boolean),
  };
}

/** A problem from the shared rules, in words. */
export function problemText(why, audience) {
  if (!why?.startsWith("limit.")) return why && t(`pricing.problem.${why}`);
  const key = why.slice(6);
  return t("pricing.problem.limit", { what: t(`pricing.limitName.${key}`), max: PLAN_LIMITS[audience].find((l) => l.key === key)?.max });
}

/**
 * Make or change a plan (PAY-01). Free is offered only for families; a classroom plan always
 * needs a price and has no trial.
 * @param {{ plan: any, onClose: () => void, onSave: (body: any) => Promise<void> }} props plan null = a new one
 */
export default function PlanDialog({ plan, onClose, onSave }) {
  const [f, setF] = useState(() => ({
    audience: plan?.audience || "family",
    name: plan?.name || "",
    blurb: plan?.blurb || "",
    free: plan?.free || false,
    prices: plan?.prices?.length ? plan.prices.map((p) => row(p.currency, p)) : [row("KES")],
    trial: plan ? String(plan.trial_days) : "0",
    limits: plan ? Object.fromEntries(Object.entries(plan.limits).map(([k, v]) => [k, v === null ? "" : String(v)])) : START.family,
    features: (plan?.features || []).join("\n"),
  }));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (part) => setF((x) => ({ ...x, ...part }));
  const setPrice = (i, part) => set({ prices: f.prices.map((p, n) => (n === i ? { ...p, ...part } : p)) });
  const unused = Object.keys(CURRENCIES).filter((c) => !f.prices.some((p) => p.currency === c));
  const live = plan?.status === "live";

  const save = async (e) => {
    e.preventDefault();
    const next = toPlan(f, plan);
    if (next.features.length > PLAN_RULES.features || next.features.some((x) => x.length > PLAN_RULES.feature)) return setError(t("pricing.problem.features", { n: PLAN_RULES.features, chars: PLAN_RULES.feature }));
    if (!(Number.isInteger(next.trial_days) && next.trial_days >= 0 && next.trial_days <= PLAN_RULES.trial)) return setError(t("pricing.problem.trial", { max: PLAN_RULES.trial }));
    const why = planProblem(next, { live });
    if (why) return setError(problemText(why, f.audience));
    setBusy(true);
    try {
      const { id: _id, status: _status, ...body } = next;
      await onSave(body);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <StaffDialog
      title={plan ? t("pricing.editTitle", { name: plan.name }) : t("pricing.newTitle")}
      sub={live ? t("pricing.editLive") : t("pricing.editDraft")}
      onClose={onClose}
      onSubmit={save}
      actions={
        <>
          <Button onClick={onClose}>{t("pricing.cancel")}</Button>
          <Button type="submit" variant="contained" disabled={busy}>
            {live ? t("pricing.saveLive") : t("pricing.save")}
          </Button>
        </>
      }
    >
      {error && (
        <Alert severity="error" sx={{ borderRadius: 4 }}>
          {error}
        </Alert>
      )}
      {!plan && (
        <Field label={t("pricing.who")} id="plan-who">
          <Box id="plan-who" role="group" aria-label={t("pricing.who")} sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
            {["family", "classroom"].map((a) => (
              <ChoiceChip key={a} on={f.audience === a} onClick={() => a !== f.audience && set({ audience: a, free: false, trial: "0", limits: START[a] })}>
                {t(`pricing.audience.${a}`)}
              </ChoiceChip>
            ))}
          </Box>
        </Field>
      )}
      <Field label={t("pricing.name")} id="plan-name">
        <TextField id="plan-name" value={f.name} onChange={(e) => set({ name: e.target.value })} slotProps={{ htmlInput: { maxLength: PLAN_RULES.name } }} sx={inputSx} />
      </Field>
      <Field label={t("pricing.blurb")} id="plan-blurb">
        <TextField id="plan-blurb" value={f.blurb} onChange={(e) => set({ blurb: e.target.value })} slotProps={{ htmlInput: { maxLength: PLAN_RULES.blurb } }} sx={inputSx} />
      </Field>
      <DialogSection title={t("pricing.price")} hint={t(f.audience === "classroom" ? "pricing.classroomHint" : "pricing.priceHint")}>
        {f.audience === "family" && (
          <Box role="group" aria-label={t("pricing.price")} sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
            <ChoiceChip on={!f.free} onClick={() => set({ free: false })}>
              {t("pricing.paid")}
            </ChoiceChip>
            <ChoiceChip on={f.free} onClick={() => set({ free: true })}>
              {t("pricing.free")}
            </ChoiceChip>
          </Box>
        )}
        {!f.free &&
          f.prices.map((p, i) => (
            <Box key={p.currency} data-price={p.currency} sx={{ display: "grid", gap: 1, gridTemplateColumns: { xs: "1fr 1fr", sm: "120px 1fr 1fr 44px" }, alignItems: "end" }}>
              <Box sx={{ gridColumn: { xs: "1 / -1", sm: "auto" } }}>
                <Field label={t("pricing.currency")} id={`cur-${i}`}>
                  <TextField select id={`cur-${i}`} value={p.currency} onChange={(e) => setPrice(i, { currency: e.target.value })} slotProps={{ htmlInput: { "aria-label": t("pricing.currency") } }} sx={inputSx}>
                    {[p.currency, ...unused].map((c) => (
                      <MenuItem key={c} value={c}>
                        {c}
                      </MenuItem>
                    ))}
                  </TextField>
                </Field>
              </Box>
              {["month", "year"].map((per) => (
                <Field key={per} label={t(`pricing.each.${per}`)} id={`${per}-${i}`}>
                  <TextField id={`${per}-${i}`} value={p[per]} onChange={(e) => setPrice(i, { [per]: e.target.value })} placeholder={t("pricing.notSold")} slotProps={{ htmlInput: { inputMode: "decimal" } }} sx={inputSx} />
                </Field>
              ))}
              {f.prices.length > 1 && (
                <Button color="error" aria-label={t("pricing.removeCurrency", { c: p.currency })} onClick={() => set({ prices: f.prices.filter((_, n) => n !== i) })} sx={{ minWidth: 44, minHeight: 48 }}>
                  ✕
                </Button>
              )}
            </Box>
          ))}
        {!f.free && unused.length > 0 && (
          <Button sx={{ alignSelf: "flex-start" }} onClick={() => set({ prices: [...f.prices, row(unused.includes("USD") ? "USD" : unused[0])] })}>
            {t("pricing.addCurrency")}
          </Button>
        )}
        {!f.free && f.audience === "family" && (
          <Field label={t("pricing.trialDays")} id="plan-trial">
            <TextField id="plan-trial" value={f.trial} onChange={(e) => set({ trial: e.target.value })} slotProps={{ htmlInput: { inputMode: "numeric" } }} sx={{ ...inputSx, maxWidth: 160 }} />
          </Field>
        )}
      </DialogSection>
      <DialogSection title={t("pricing.limits")} hint={t(`pricing.limitsHint.${f.audience}`)}>
        <Box sx={{ display: "grid", gap: 1.25, gridTemplateColumns: { xs: "1fr 1fr", sm: "repeat(auto-fit, minmax(130px, 1fr))" }, alignItems: "end" }}>
          {PLAN_LIMITS[f.audience].map(({ key, must }) => (
            <Field key={key} label={t(`pricing.limitName.${key}`)} id={`limit-${key}`}>
              <TextField id={`limit-${key}`} value={f.limits[key] || ""} onChange={(e) => set({ limits: { ...f.limits, [key]: e.target.value } })} placeholder={must ? "" : t("pricing.unlimited")} slotProps={{ htmlInput: { inputMode: "numeric" } }} sx={inputSx} />
            </Field>
          ))}
        </Box>
      </DialogSection>
      <Field label={t("pricing.features")} id="plan-features">
        <TextField id="plan-features" multiline minRows={3} value={f.features} onChange={(e) => set({ features: e.target.value })} sx={inputSx} />
        <Typography sx={{ fontSize: 13, color: "text.secondary" }}>{t("pricing.featuresHint")}</Typography>
      </Field>
    </StaffDialog>
  );
}
