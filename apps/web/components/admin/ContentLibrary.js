"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Typography from "@mui/material/Typography";
import { bundledContent } from "@trailbuddies/content";
import { can, checkList, checkOf, nextToCheck } from "@trailbuddies/domain";
import { t } from "@trailbuddies/i18n";
import { colors } from "@trailbuddies/tokens";
import { ChoiceChip, Pill } from "@/components/builder/parts";
import { api } from "@/lib/account";
import DraftBanner from "./DraftBanner";
import { CheckPill, reviewHref } from "./ReviewCheck";
import { StaffHead, useStaff } from "./StaffShell";

/** Save the published version as a file, for `pnpm content export:apply` (CMS-02). */
async function exportFile() {
  const data = await api.request("/admin/content/export");
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `trailbuddies-content-v${data.version}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Uploaded pictures waiting for a reviewer or admin (CMS-03). Children never see them before. */
function Approvals({ me, onDone, say }) {
  const [list, setList] = useState(/** @type {any[] | null} */ (null));
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let live = true;
    api.contentAssets().then((d) => live && setList(d.assets), () => live && setList([]));
    return () => {
      live = false;
    };
  }, [reload]);
  const waiting = (list || []).filter((a) => a.approval === "waiting");
  if (!waiting.length) return null;
  const decide = async (a, approve) => {
    try {
      await api.decideContentAsset(a.id, approve);
      say("success", t(approve ? "cms.pic.approved" : "cms.pic.refused"));
      setReload((n) => n + 1);
      onDone();
    } catch (e) {
      say("error", e.message);
    }
  };
  return (
    <Card sx={{ p: 2, display: "flex", flexDirection: "column", gap: 1.25 }} data-testid="approvals">
      <Typography component="h2" sx={{ fontWeight: 800, fontSize: 18 }}>
        {t("cms.pic.waitingTitle", { n: waiting.length })}
      </Typography>
      <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))" }}>
        {waiting.map((a) => (
          <Box key={a.id} data-asset={a.id} sx={{ border: `2px solid ${colors.line}`, borderRadius: 4.5, p: 1.25, display: "flex", flexDirection: "column", gap: 1 }}>
            <Box
              role="img"
              aria-label={a.label || t("cms.pic.upload")}
              sx={{ aspectRatio: "1", borderRadius: 3.5, bgcolor: colors.sand, backgroundImage: `url("${api.contentAssetUrl(a.id)}")`, backgroundSize: "cover", backgroundPosition: "center" }}
            />
            <Typography sx={{ fontSize: 14 }}>
              <b>{a.label || t("cms.pic.unnamed")}</b>
              <br />
              <Box component="span" sx={{ color: "text.secondary" }}>
                {t("cms.pic.by", { who: a.uploaded_by })}
              </Box>
            </Typography>
            {a.uploaded_by === me.email && me.role !== "admin" ? (
              <Typography sx={{ fontSize: 13, color: "text.secondary" }}>{t("cms.pic.notOwn")}</Typography>
            ) : (
              <Box sx={{ display: "flex", gap: 1 }}>
                <Button size="small" variant="contained" onClick={() => decide(a, true)}>
                  {t("cms.pic.approve")}
                </Button>
                <Button size="small" color="error" onClick={() => decide(a, false)}>
                  {t("cms.pic.refuse")}
                </Button>
              </Box>
            )}
          </Box>
        ))}
      </Box>
    </Card>
  );
}

/**
 * E02 Content library (CMS-02): every built-in trail and unit, as the draft has it. The first
 * time, an admin imports the content files bundled in this app as version 1; after that, edits
 * go into a draft of the next version and children keep the published one until an admin
 * publishes it (the content packs devices download are rebuilt then).
 */
/**
 * CNT-05: how many trails and units in this app's bundle the content admin doesn't have.
 * @param {{ id: string, units: { id: string }[] }[]} subjects what the admin has (live + draft)
 */
function newInApp(subjects, badgeIds) {
  const have = new Set(subjects.flatMap((s) => s.units.map((u) => u.id)));
  const known = new Set(subjects.map((s) => s.id));
  const { catalogue, units, badges } = bundledContent();
  const shipped = new Set(units.map((u) => u.id));
  let trails = 0;
  let n = 0;
  for (const s of catalogue.subjects) {
    const missing = s.units.filter((u) => shipped.has(u.id) && !have.has(u.id)).length;
    n += missing;
    if (missing && !known.has(s.id)) trails += 1;
  }
  // BDG-05: built-in badges (the secret ones) newer than the admin's badges.
  const kept = badgeIds ? new Set(badgeIds) : null;
  return { trails, units: n, badges: kept ? badges.filter((b) => !kept.has(b.id)).length : 0 };
}

/**
 * CMS-14: how far the owner's review has got, filters, and a button to start (or carry on)
 * reviewing units one by one in trail order. Children keep playing everything meanwhile.
 */
function Checklist({ subjects, checks, show, setShow }) {
  const { units, counts } = checkList(subjects, checks);
  const next = nextToCheck(units);
  return (
    <Card sx={{ p: 2, display: "flex", flexDirection: "column", gap: 1.25 }} data-testid="checklist">
      <Box sx={{ display: "flex", gap: 1.5, alignItems: "center", flexWrap: "wrap" }}>
        <Box sx={{ flex: "1 1 280px" }}>
          <Typography component="h2" sx={{ fontWeight: 800, fontSize: 18 }}>
            {t("check.listTitle")}
          </Typography>
          <Typography sx={{ fontSize: 14, color: "text.secondary" }}>{t("check.listSub", { ok: counts.ok, all: counts.all })}</Typography>
        </Box>
        {next ? (
          <Button variant="contained" component={Link} href={reviewHref(next.id)} data-start-review>
            {counts.ok + counts.changes ? t("check.carryOn") : t("check.start")}
          </Button>
        ) : (
          <Typography sx={{ fontWeight: 700, color: colors.leaf.deep }}>{t("check.allDone")}</Typography>
        )}
      </Box>
      <Box sx={{ height: 10, borderRadius: 5, bgcolor: colors.sand, overflow: "hidden", display: "flex" }} aria-hidden="true">
        <Box sx={{ width: `${(100 * counts.ok) / Math.max(1, counts.all)}%`, bgcolor: colors.leaf.main }} />
        <Box sx={{ width: `${(100 * counts.changes) / Math.max(1, counts.all)}%`, bgcolor: colors.bad.main }} />
      </Box>
      <Box role="group" aria-label={t("check.filter")} sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
        {["all", "to-review", "changes", "ok"].map((k) => (
          <ChoiceChip key={k} on={show === k} onClick={() => setShow(k)}>
            {t(`check.show.${k}`, { n: counts[k] })}
          </ChoiceChip>
        ))}
      </Box>
    </Card>
  );
}

export default function ContentLibrary() {
  const me = useStaff();
  const [data, setData] = useState(/** @type {any} */ (null));
  const [msg, setMsg] = useState(/** @type {{ tone: "success" | "error" | "info", text: string } | null} */ (null));
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(false);
  const [checks, setChecks] = useState(/** @type {Record<string, any> | null} */ (null));
  const [show, setShow] = useState("all");
  const say = (tone, text) => setMsg({ tone, text });
  const refresh = () => setReload((n) => n + 1);

  useEffect(() => {
    let live = true;
    api.content().then(
      (d) => live && setData(d),
      (e) => live && setMsg({ tone: "error", text: e.message }),
    );
    api.contentChecks().then(
      (d) => live && setChecks(d.checks || {}),
      () => live && setChecks(null),
    );
    return () => {
      live = false;
    };
  }, [reload]);

  const importNow = async () => {
    setBusy(true);
    try {
      await api.importContent(bundledContent());
      say("success", t(data?.imported ? "cms.badgesImported" : "cms.imported"));
      refresh();
    } catch (e) {
      say("error", [e.message, ...(e.problems || []).slice(0, 5)].join(" · "));
    }
    setBusy(false);
  };

  // CNT-05: trails and units this app ships that the content admin doesn't have yet.
  const bringIn = async () => {
    setBusy(true);
    try {
      const out = await api.importNewContent(bundledContent());
      say(
        "success",
        [
          out.added.units.length ? t("cms.newImported", { trails: out.added.trails.length, units: out.added.units.length }) : "",
          out.added.badges?.length ? t("cms.newBadgesImported", { n: out.added.badges.length }) : "",
        ]
          .filter(Boolean)
          .join(" "),
      );
      refresh();
    } catch (e) {
      say("error", [e.message, ...(e.problems || []).slice(0, 5)].join(" · "));
    }
    setBusy(false);
  };

  const subjects = data?.subjects || [];
  const units = subjects.reduce((n, s) => n + s.units.length, 0);
  const fresh = data?.imported ? newInApp(subjects, data.has_badges ? data.badge_ids || [] : null) : { trails: 0, units: 0, badges: 0 };
  return (
    <>
      <StaffHead title={t("cms.title")} sub={data?.imported ? t("cms.sub", { trails: subjects.length, units }) : t("cms.subEmpty")}>
        {data?.imported && can(me.role, "publish") && (
          <Button variant="outlined" onClick={() => exportFile().catch((e) => say("error", e.message))}>
            {t("cms.export")}
          </Button>
        )}
      </StaffHead>
      {msg && (
        <Alert severity={msg.tone} onClose={() => setMsg(null)} sx={{ borderRadius: 4 }} role="status">
          {msg.text}
        </Alert>
      )}
      {data && !data.imported && (
        <Card sx={{ p: 2.5, display: "flex", flexDirection: "column", gap: 1.25, maxWidth: 720 }}>
          <Typography component="h2" sx={{ fontWeight: 800, fontSize: 20 }}>
            {t("cms.importTitle")}
          </Typography>
          <Typography>{t("cms.importBody")}</Typography>
          {can(me.role, "publish") ? (
            <Button variant="contained" disabled={busy} onClick={importNow} sx={{ alignSelf: "flex-start" }}>
              {t("cms.import")}
            </Button>
          ) : (
            <Typography sx={{ color: "text.secondary" }}>{t("cms.importAdmin")}</Typography>
          )}
        </Card>
      )}
      {data?.imported && (
        <>
          <DraftBanner data={data} />
          {!data.has_badges && can(me.role, "publish") && (
            <Card sx={{ p: 2, display: "flex", gap: 1.5, alignItems: "center", flexWrap: "wrap" }}>
              <Typography sx={{ flex: "1 1 280px" }}>{t("cms.badgesImport")}</Typography>
              <Button variant="outlined" disabled={busy} onClick={importNow}>
                {t("cms.badgesImportGo")}
              </Button>
            </Card>
          )}
          {(fresh.units > 0 || fresh.badges > 0) && can(me.role, "edit") && (
            <Card data-new-content sx={{ p: 2, display: "flex", gap: 1.5, alignItems: "center", flexWrap: "wrap" }}>
              <Typography sx={{ flex: "1 1 280px" }}>
                {[
                  fresh.units > 0 ? t("cms.newContent", { trails: fresh.trails, units: fresh.units }) : "",
                  fresh.badges > 0 ? t("cms.newBadges", { n: fresh.badges }) : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              </Typography>
              <Button variant="contained" disabled={busy} onClick={bringIn}>
                {t("cms.newContentGo")}
              </Button>
            </Card>
          )}
          {can(me.role, "approve-asset") && <Approvals me={me} onDone={refresh} say={say} />}
          {checks && <Checklist subjects={subjects} checks={checks} show={show} setShow={setShow} />}
          <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 320px), 1fr))", alignItems: "start" }}>
            {subjects.map((s) => (
              <Card key={s.id} sx={{ p: 2, display: "flex", flexDirection: "column", gap: 0.5 }} data-subject={s.id}>
                <Typography component="h2" sx={{ fontWeight: 800, fontSize: 18, mb: 0.5 }}>
                  {s.name}
                </Typography>
                {s.units.filter((u) => show === "all" || !checks || (u.has_content && checkOf(checks, u.id) === show)).map((u) => {
                  const body = (
                    <>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Box component="span" sx={{ fontWeight: 700 }}>
                          {u.title}
                        </Box>
                        <br />
                        <Box component="span" sx={{ color: "text.secondary", fontSize: 13 }}>
                          {u.has_content ? t("cms.unitLine", { n: u.items, band: t(`band.${u.band}`) }) : t("cms.planned")}
                        </Box>
                        {(u.edited || u.status === "draft" || (checks && u.has_content)) && (
                          <Box sx={{ mt: 0.5, display: "flex", gap: 0.75, flexWrap: "wrap" }}>
                            {u.edited ? <Pill tone="sun">{t("cms.edited")}</Pill> : u.status === "draft" && <Pill>{t("cms.status.draft")}</Pill>}
                            {checks && u.has_content && <CheckPill state={checkOf(checks, u.id)} />}
                          </Box>
                        )}
                      </Box>
                      {u.has_content && (
                        <Box component="span" sx={{ color: colors.leaf.deep, fontWeight: 700, fontSize: 14, whiteSpace: "nowrap" }}>
                          {can(me.role, "edit") ? t("cms.edit") : t("cms.view")} ›
                        </Box>
                      )}
                    </>
                  );
                  const sx = { display: "flex", alignItems: "center", gap: 1, py: 1, borderTop: `1px solid ${colors.line}`, textDecoration: "none", color: "text.primary" };
                  return u.has_content ? (
                    <Box key={u.id} component={Link} href={`/admin/content/unit?id=${encodeURIComponent(u.id)}`} sx={sx} data-unit={u.id}>
                      {body}
                    </Box>
                  ) : (
                    <Box key={u.id} sx={{ ...sx, opacity: 0.6 }} data-unit={u.id}>
                      {body}
                    </Box>
                  );
                })}
              </Card>
            ))}
          </Box>
        </>
      )}
    </>
  );
}
