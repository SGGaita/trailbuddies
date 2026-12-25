"use client";
import { useEffect, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { currencyFor, discountRuns, planProblem } from "@trailbuddies/domain";
import { t } from "@trailbuddies/i18n";
import { colors } from "@/lib/tokens";
import { api } from "@/lib/account";
import { Pill, inputSx } from "@/components/builder/parts";
import PeriodPicker from "@/components/plans/PeriodPicker";
import PlanCard, { offText } from "@/components/plans/PlanCard";
import DiscountDialog from "./DiscountDialog";
import PlanDialog, { problemText } from "./PlanDialog";
import StaffDialog from "./StaffDialog";
import { StaffHead } from "./StaffShell";

const TONE = { draft: "sand", live: "ok", archived: "bad" };
const day = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

/** When a discount runs, in words. */
function runs(d) {
  if (d.starts_on && d.ends_on) return t("pricing.between", { from: day(d.starts_on), to: day(d.ends_on) });
  if (d.starts_on) return t("pricing.from", { from: day(d.starts_on) });
  return d.ends_on ? t("pricing.until", { to: day(d.ends_on) }) : t("pricing.always");
}

/**
 * Plans & prices (PAY-01): admins make plans for families and classrooms, set their prices,
 * limits and discounts, and publish them. Cards look the way families see them. Only a family
 * plan can be free. No payment is taken anywhere yet.
 */
export default function PlansAdmin() {
  const [data, setData] = useState(/** @type {any} */ (null));
  const [note, setNote] = useState(/** @type {{ tone: "success" | "error", text: string } | null} */ (null));
  const [open, setOpen] = useState(/** @type {{ kind: "plan" | "discount" | "publish" | "archive" | "delete", item: any } | null} */ (null));
  const [reload, setReload] = useState(0);
  const [period, setPeriod] = useState(/** @type {"month" | "year"} */ ("month"));
  const [picked, setPicked] = useState("");

  useEffect(() => {
    let live = true;
    api.adminPlans().then(
      (d) => live && setData(d),
      (e) => live && setNote({ tone: "error", text: e.message }),
    );
    return () => {
      live = false;
    };
  }, [reload]);

  /** Do it, close the dialog and say so. A dialog shows its own error (it stays open). */
  const done = async (fn, text) => {
    await fn();
    setOpen(null);
    setNote({ tone: "success", text });
    setReload((n) => n + 1);
  };
  const run = (fn, text) =>
    done(fn, text).catch((e) => {
      setOpen(null);
      setNote({ tone: "error", text: e.message });
    });

  const plans = data?.plans || [];
  const discounts = data?.discounts || [];
  const today = new Date().toISOString().slice(0, 10);
  const currencies = [...new Set(plans.flatMap((p) => p.prices.map((x) => x.currency)))];
  const currency = currencies.includes(picked) ? picked : currencyFor(plans, "KE");
  const named = (ids) => (ids.length ? ids.map((id) => plans.find((p) => p.id === id)?.name || id).join(", ") : t("pricing.allPaid"));

  const move = (p, by) => {
    const group = plans.filter((x) => x.audience === p.audience);
    const other = group[group.indexOf(p) + by];
    const ids = plans.map((x) => (x === p ? other.id : x === other ? p.id : x.id));
    run(() => api.orderPlans(ids), t("pricing.moved", { name: p.name }));
  };
  const publish = (p) => {
    const why = planProblem(p, { live: true });
    if (why) return setNote({ tone: "error", text: `${p.name}: ${problemText(why, p.audience)}` });
    setOpen({ kind: "publish", item: p });
  };

  return (
    <>
      <StaffHead title={t("pricing.adminTitle")} sub={t("pricing.adminSub")}>
        <Button variant="outlined" disabled={!data} onClick={() => setOpen({ kind: "discount", item: null })}>
          {t("pricing.newDiscount")}
        </Button>
        <Button variant="contained" disabled={!data} onClick={() => setOpen({ kind: "plan", item: null })}>
          {t("pricing.newPlan")}
        </Button>
      </StaffHead>
      {note && (
        <Alert severity={note.tone} onClose={() => setNote(null)} sx={{ borderRadius: 4 }} role="status">
          {note.text}
        </Alert>
      )}
      <Alert severity="info" sx={{ borderRadius: 4 }}>
        {t("pricing.adminNoPay")}
      </Alert>
      {!data ? (
        !note && <Typography>{t("staff.loading")}</Typography>
      ) : (
        <>
          <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap", alignItems: "center" }}>
            <PeriodPicker value={period} onChange={setPeriod} />
            {currencies.length > 1 && (
              <TextField select value={currency} onChange={(e) => setPicked(e.target.value)} slotProps={{ htmlInput: { "aria-label": t("pricing.showIn") } }} sx={{ ...inputSx, minWidth: 110 }}>
                {currencies.map((c) => (
                  <MenuItem key={c} value={c}>
                    {c}
                  </MenuItem>
                ))}
              </TextField>
            )}
          </Box>
          {["family", "classroom"].map((audience) => {
            const group = plans.filter((p) => p.audience === audience);
            return (
              <Box key={audience} component="section" aria-label={t(`pricing.group.${audience}`)} sx={{ display: "flex", flexDirection: "column", gap: 1.25 }}>
                <Box>
                  <Typography component="h2" sx={{ fontWeight: 800, fontSize: 20 }}>
                    {t(`pricing.group.${audience}`)}
                  </Typography>
                  <Typography sx={{ color: "text.secondary", fontSize: 14 }}>{t(`pricing.groupHint.${audience}`)}</Typography>
                </Box>
                {!group.length && <Typography sx={{ color: "text.secondary" }}>{t("pricing.noPlans")}</Typography>}
                <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 290px), 1fr))", alignItems: "start" }}>
                  {group.map((p, i) => (
                    <PlanCard key={p.id} plan={p} currency={currency} period={period} discounts={discounts} today={today} tags={<Pill tone={TONE[p.status]}>{t(`pricing.status.${p.status}`)}</Pill>}>
                      {p.families > 0 && (
                        <Typography sx={{ fontSize: 13, color: "text.secondary" }}>{p.families === 1 ? t("pricing.familiesOne") : t("pricing.families", { n: p.families })}</Typography>
                      )}
                      <Box sx={{ display: "flex", gap: 0.75, flexWrap: "wrap", borderTop: `1px solid ${colors.line}`, pt: 1.25 }}>
                        <Button size="small" variant="outlined" aria-label={t("pricing.editTitle", { name: p.name })} onClick={() => setOpen({ kind: "plan", item: p })}>
                          {t("pricing.edit")}
                        </Button>
                        {p.status === "live" ? (
                          <Button size="small" aria-label={t("pricing.archiveName", { name: p.name })} onClick={() => setOpen({ kind: "archive", item: p })}>
                            {t("pricing.archive")}
                          </Button>
                        ) : (
                          <Button size="small" variant="contained" aria-label={t("pricing.publishName", { name: p.name })} onClick={() => publish(p)}>
                            {t("pricing.publish")}
                          </Button>
                        )}
                        {p.status === "draft" && !p.keep && !p.families && (
                          <Button size="small" color="error" aria-label={t("pricing.deleteName", { name: p.name })} onClick={() => setOpen({ kind: "delete", item: p })}>
                            {t("pricing.delete")}
                          </Button>
                        )}
                        {i > 0 && (
                          <Button size="small" aria-label={t("pricing.earlier", { name: p.name })} onClick={() => move(p, -1)} sx={{ minWidth: 40 }}>
                            ←
                          </Button>
                        )}
                        {i < group.length - 1 && (
                          <Button size="small" aria-label={t("pricing.later", { name: p.name })} onClick={() => move(p, 1)} sx={{ minWidth: 40 }}>
                            →
                          </Button>
                        )}
                      </Box>
                    </PlanCard>
                  ))}
                </Box>
              </Box>
            );
          })}
          <Box component="section" aria-label={t("pricing.discounts")} sx={{ display: "flex", flexDirection: "column", gap: 1.25 }}>
            <Box>
              <Typography component="h2" sx={{ fontWeight: 800, fontSize: 20 }}>
                {t("pricing.discounts")}
              </Typography>
              <Typography sx={{ color: "text.secondary", fontSize: 14 }}>{t("pricing.discountsHint")}</Typography>
            </Box>
            {!discounts.length && <Typography sx={{ color: "text.secondary" }}>{t("pricing.noDiscounts")}</Typography>}
            {discounts.map((d) => {
              const state = !d.active ? "paused" : discountRuns(d, today) ? "running" : d.starts_on > today ? "planned" : "over";
              return (
                <Card key={d.id} data-discount={d.id} sx={{ p: 2, borderRadius: 4.5, display: "flex", gap: 1.5, flexWrap: "wrap", alignItems: "center" }}>
                  <Box sx={{ flex: "1 1 240px", minWidth: 0 }}>
                    <Box sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap" }}>
                      <Typography component="h3" sx={{ fontWeight: 800, overflowWrap: "anywhere" }}>
                        {d.name}
                      </Typography>
                      <Pill tone={state === "running" ? "ok" : state === "planned" ? "sky" : "sand"}>{t(`pricing.discountState.${state}`)}</Pill>
                    </Box>
                    <Typography sx={{ fontSize: 14 }}>
                      {offText(d)} · {named(d.plans)} · {t(`pricing.onPeriod.${d.period}`)}
                    </Typography>
                    <Typography sx={{ fontSize: 14, color: "text.secondary" }}>
                      {d.code ? t("pricing.codeIs", { code: d.code }) : t("pricing.everyone")} · {runs(d)}
                    </Typography>
                  </Box>
                  <Button size="small" variant="outlined" aria-label={t("pricing.editTitle", { name: d.name })} onClick={() => setOpen({ kind: "discount", item: d })}>
                    {t("pricing.edit")}
                  </Button>
                </Card>
              );
            })}
          </Box>
        </>
      )}
      {open?.kind === "plan" && (
        <PlanDialog
          plan={open.item}
          onClose={() => setOpen(null)}
          onSave={(body) => done(() => (open.item ? api.savePlan(open.item.id, body) : api.addPlan(body)), t(open.item ? "pricing.saved" : "pricing.added", { name: body.name }))}
        />
      )}
      {open?.kind === "discount" && (
        <DiscountDialog
          discount={open.item}
          plans={plans}
          discounts={discounts}
          onClose={() => setOpen(null)}
          onSave={(body) => done(() => (open.item ? api.saveDiscount(open.item.id, body) : api.addDiscount(body)), t("pricing.saved", { name: body.name }))}
          onDelete={() => done(() => api.deleteDiscount(open.item.id), t("pricing.deleted", { name: open.item.name }))}
        />
      )}
      {(open?.kind === "publish" || open?.kind === "archive" || open?.kind === "delete") && (
        <StaffDialog
          title={t(`pricing.${open.kind}Title`, { name: open.item.name })}
          onClose={() => setOpen(null)}
          size="xs"
          actions={
            <>
              <Button onClick={() => setOpen(null)}>{t("pricing.cancel")}</Button>
              <Button
                variant="contained"
                color={open.kind === "delete" ? "error" : "primary"}
                onClick={() =>
                  run(
                    () => (open.kind === "delete" ? api.deletePlan(open.item.id) : api.setPlanStatus(open.item.id, open.kind === "publish" ? "live" : "archived")),
                    t({ publish: "pricing.published", archive: "pricing.archived", delete: "pricing.deleted" }[open.kind], { name: open.item.name }),
                  )
                }
              >
                {t(`pricing.${open.kind}`)}
              </Button>
            </>
          }
        >
          <Typography>{t(`pricing.${open.kind}Body.${open.item.audience}`)}</Typography>
          {open.kind === "publish" && open.item.families > 0 && (
            <Alert severity="warning" sx={{ borderRadius: 4 }}>
              {t("pricing.publishLimits", { n: open.item.families, learners: open.item.limits.learners, devices: open.item.limits.devices })}
            </Alert>
          )}
        </StaffDialog>
      )}
    </>
  );
}
