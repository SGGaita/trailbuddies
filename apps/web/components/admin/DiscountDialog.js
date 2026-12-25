"use client";
import { useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import { CURRENCIES, discountProblem, fromMinor, toMinor } from "@trailbuddies/domain";
import { t } from "@trailbuddies/i18n";
import { ChoiceChip, Field, inputSx } from "@/components/builder/parts";
import StaffDialog from "./StaffDialog";

/**
 * Make or change a discount: a percentage or an amount, for everyone or with a code, on some
 * plans or all paid ones, between two dates or always.
 * @param {{ discount: any, plans: any[], discounts: any[], onClose: () => void, onSave: (body: any) => Promise<void>, onDelete: () => Promise<void> }} props discount null = a new one
 */
export default function DiscountDialog({ discount: d, plans, discounts, onClose, onSave, onDelete }) {
  const [f, setF] = useState(() => ({
    name: d?.name || "",
    coded: Boolean(d?.code),
    code: d?.code || "",
    kind: d?.kind || "percent",
    value: d ? (d.kind === "percent" ? String(d.value) : fromMinor(d.value, d.currency)) : "",
    currency: d?.currency || "KES",
    plans: d?.plans || [],
    period: d?.period || "any",
    starts_on: d?.starts_on || "",
    ends_on: d?.ends_on || "",
    active: d?.active ?? true,
  }));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (part) => setF((x) => ({ ...x, ...part }));
  const paid = plans.filter((p) => !p.free && p.status !== "archived");

  const attempt = async (fn) => {
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };
  const save = (e) => {
    e.preventDefault();
    const code = f.code.trim().toUpperCase();
    const body = {
      name: f.name.trim(),
      code: f.coded ? code : null,
      kind: f.kind,
      value: f.kind === "percent" ? Number(f.value) : (toMinor(f.value, f.currency) ?? 0),
      currency: f.kind === "amount" ? f.currency : null,
      plans: f.plans,
      period: f.period,
      starts_on: f.starts_on || null,
      ends_on: f.ends_on || null,
      active: f.active,
    };
    const why = f.coded && !code ? "code" : discountProblem({ id: d?.id || "", ...body }, plans, discounts);
    if (why) return setError(t(`pricing.discountProblem.${why}`));
    attempt(() => onSave(body));
  };
  const chips = (label, value, options, onPick) => (
    <Field label={label} id={`d-${label}`}>
      <Box id={`d-${label}`} role="group" aria-label={label} sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
        {options.map(([v, text]) => (
          <ChoiceChip key={String(v)} on={value === v} onClick={() => onPick(v)}>
            {text}
          </ChoiceChip>
        ))}
      </Box>
    </Field>
  );

  return (
    <StaffDialog
      title={d ? t("pricing.editTitle", { name: d.name }) : t("pricing.newDiscount")}
      sub={t("pricing.discountSub")}
      onClose={onClose}
      onSubmit={save}
      actions={
        <>
          {d && (
            <Button color="error" disabled={busy} onClick={() => attempt(onDelete)} sx={{ mr: "auto" }}>
              {t("pricing.delete")}
            </Button>
          )}
          <Button onClick={onClose}>{t("pricing.cancel")}</Button>
          <Button type="submit" variant="contained" disabled={busy}>
            {t("pricing.save")}
          </Button>
        </>
      }
    >
      {error && (
        <Alert severity="error" sx={{ borderRadius: 4 }}>
          {error}
        </Alert>
      )}
      <Field label={t("pricing.discountName")} id="d-name">
        <TextField id="d-name" value={f.name} onChange={(e) => set({ name: e.target.value })} slotProps={{ htmlInput: { maxLength: 60 } }} sx={inputSx} />
      </Field>
      {chips(t("pricing.takeOff"), f.kind, [["percent", t("pricing.percent")], ["amount", t("pricing.amount")]], (kind) => set({ kind, value: "" }))}
      <Box sx={{ display: "grid", gap: 1.25, gridTemplateColumns: "1fr 1fr" }}>
        <Field label={t(f.kind === "percent" ? "pricing.percentOff" : "pricing.amountOff")} id="d-value">
          <TextField id="d-value" value={f.value} onChange={(e) => set({ value: e.target.value })} slotProps={{ htmlInput: { inputMode: "decimal" } }} sx={inputSx} />
        </Field>
        {f.kind === "amount" && (
          <Field label={t("pricing.currency")} id="d-currency">
            <TextField select id="d-currency" value={f.currency} onChange={(e) => set({ currency: e.target.value })} sx={inputSx}>
              {Object.keys(CURRENCIES).map((c) => (
                <MenuItem key={c} value={c}>
                  {c}
                </MenuItem>
              ))}
            </TextField>
          </Field>
        )}
      </Box>
      {chips(t("pricing.whoGets"), f.coded, [[false, t("pricing.everyone")], [true, t("pricing.withCode")]], (coded) => set({ coded }))}
      {f.coded && (
        <Field label={t("pricing.code")} id="d-code">
          <TextField id="d-code" value={f.code} onChange={(e) => set({ code: e.target.value.toUpperCase() })} slotProps={{ htmlInput: { maxLength: 20 } }} sx={inputSx} />
        </Field>
      )}
      <Field label={t("pricing.onPlans")} id="d-plans">
        <Box id="d-plans" role="group" aria-label={t("pricing.onPlans")} sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
          <ChoiceChip on={!f.plans.length} onClick={() => set({ plans: [] })}>
            {t("pricing.allPaid")}
          </ChoiceChip>
          {paid.map((p) => (
            <ChoiceChip key={p.id} on={f.plans.includes(p.id)} onClick={() => set({ plans: f.plans.includes(p.id) ? f.plans.filter((x) => x !== p.id) : [...f.plans, p.id] })}>
              {p.name}
            </ChoiceChip>
          ))}
        </Box>
      </Field>
      {chips(t("pricing.onPrices"), f.period, [["any", t("pricing.both")], ["month", t("pricing.monthly")], ["year", t("pricing.yearly")]], (period) => set({ period }))}
      <Box sx={{ display: "grid", gap: 1.25, gridTemplateColumns: "1fr 1fr" }}>
        {["starts_on", "ends_on"].map((k) => (
          <Field key={k} label={t(`pricing.${k}`)} id={`d-${k}`}>
            <TextField id={`d-${k}`} type="date" value={f[k]} onChange={(e) => set({ [k]: e.target.value })} sx={inputSx} />
          </Field>
        ))}
      </Box>
      {chips(t("pricing.state"), f.active, [[true, t("pricing.on")], [false, t("pricing.paused")]], (active) => set({ active }))}
    </StaffDialog>
  );
}
