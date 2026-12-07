"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { checkList, checkOf, nextToCheck } from "@trailbuddies/domain";
import { t } from "@trailbuddies/i18n";
import { colors } from "@trailbuddies/tokens";
import { Pill } from "@/components/builder/parts";
import { api } from "@/lib/account";

const TONE = { "to-review": "sun", ok: "leaf", changes: "bad" };
const PILL_TONE = { "to-review": "sun", ok: "ok", changes: "bad" };

/** The chip for a unit's check (CMS-14). */
export function CheckPill({ state }) {
  return (
    <Box component="span" data-check={state}>
      <Pill tone={PILL_TONE[state]}>{t(`check.${state}`)}</Pill>
    </Box>
  );
}

/** Where a unit opens for review: the editor, with the review card first. */
export const reviewHref = (id) => `/admin/content/unit?id=${encodeURIComponent(id)}&review=1`;

/**
 * CMS-14: the owner reviews every unit one at a time. Preview it as a child, then mark it
 * **Looks good** or **Needs changes** (with a note), and go on to the next unit to review in
 * trail order. Marking never changes what children can play.
 * @param {{ unitId: string, canCheck: boolean }} props
 */
export default function ReviewCheck({ unitId, canCheck }) {
  const [subjects, setSubjects] = useState(/** @type {any[] | null} */ (null));
  const [checks, setChecks] = useState(/** @type {Record<string, any>} */ ({}));
  const [note, setNote] = useState("");
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    let live = true;
    Promise.all([api.content(), api.contentChecks()]).then(
      ([c, k]) => {
        if (!live) return;
        setSubjects(c.subjects || []);
        setChecks(k.checks || {});
        setNote(k.checks?.[unitId]?.note || "");
      },
      (e) => live && setErr(e.message),
    );
    return () => {
      live = false;
    };
  }, [unitId]);

  if (!subjects) return err ? <Typography role="alert">{err}</Typography> : null;
  const { units, counts } = checkList(subjects, checks);
  const state = checkOf(checks, unitId);
  const next = nextToCheck(checkList(subjects, { ...checks, [unitId]: { state: "ok" } }).units, unitId);
  const place = units.findIndex((u) => u.id === unitId) + 1;
  const mine = checks[unitId];

  const mark = async (to, text) => {
    setBusy(true);
    setErr("");
    try {
      const out = await api.setContentCheck(unitId, to, text);
      setChecks((k) => {
        const copy = { ...k };
        if (out.check) copy[unitId] = out.check;
        else delete copy[unitId];
        return copy;
      });
      setAsking(false);
    } catch (e) {
      setErr([e.message, ...(e.problems || [])].join(" · "));
    }
    setBusy(false);
  };

  return (
    <Card sx={{ p: 2, display: "flex", flexDirection: "column", gap: 1.25, border: `2px solid ${colors[TONE[state]].main}` }} data-testid="review-check">
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
        <Typography component="h2" sx={{ fontWeight: 800, fontSize: 18, flex: "1 1 auto" }}>
          {t("check.title")}
        </Typography>
        <CheckPill state={state} />
        <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
          {t("check.progress", { at: place, of: counts.all, left: counts["to-review"] })}
        </Typography>
      </Box>
      <Typography sx={{ fontSize: 14 }}>{t("check.how")}</Typography>
      {mine && (
        <Typography sx={{ fontSize: 13, color: "text.secondary" }}>
          {t("check.by", { who: mine.by, when: new Date(mine.at).toLocaleDateString() })}
          {mine.note ? ` · ${mine.note}` : ""}
        </Typography>
      )}
      {canCheck && (asking || state === "changes") && (
        <TextField
          size="small"
          label={t("check.note")}
          value={note}
          multiline
          minRows={2}
          onChange={(e) => setNote(e.target.value.slice(0, 500))}
          sx={{ maxWidth: 640 }}
        />
      )}
      {err && (
        <Typography role="alert" sx={{ color: colors.bad.main, fontWeight: 700, fontSize: 13 }}>
          {err}
        </Typography>
      )}
      <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center" }}>
        {canCheck && (
          <>
            <Button variant="contained" color="success" disabled={busy} onClick={() => mark("ok", note)}>
              {t("check.ok")}
            </Button>
            {asking || state === "changes" ? (
              <Button variant="contained" color="error" disabled={busy || !note.trim()} onClick={() => mark("changes", note)}>
                {t("check.saveChanges")}
              </Button>
            ) : (
              <Button variant="outlined" color="error" disabled={busy} onClick={() => setAsking(true)}>
                {t("check.changes")}
              </Button>
            )}
            {state !== "to-review" && (
              <Button color="inherit" disabled={busy} onClick={() => mark("to-review")}>
                {t("check.again")}
              </Button>
            )}
          </>
        )}
        <Box sx={{ flex: "1 1 auto" }} />
        {next ? (
          <Button component={Link} href={reviewHref(next.id)} variant={state === "to-review" ? "text" : "contained"} data-next={next.id}>
            {t("check.next", { title: next.title })}
          </Button>
        ) : (
          <Typography sx={{ fontWeight: 700, color: colors.leaf.deep }}>{t("check.allDone")}</Typography>
        )}
      </Box>
    </Card>
  );
}
