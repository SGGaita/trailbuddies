"use client";
import { useEffect, useMemo, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { ALL_UNITS_LIST, buddyScripts } from "@trailbuddies/content";
import { VOICE_BUDDIES, can, findLines, recordingState, voiceLines, wordsHash } from "@trailbuddies/domain";
import { en, t } from "@trailbuddies/i18n";
import { colors } from "@trailbuddies/tokens";
import { Pill } from "@/components/builder/parts";
import { api } from "@/lib/account";
import { uploadRecording } from "@/lib/voiceUpload";
import { StaffHead, useStaff } from "./StaffShell";
import VoicesTabs from "./VoicesTabs";

const PAGE = 60;
const MARK = { yes: "✓", old: "↻", no: "–" };
const FILTERS = ["all", ...VOICE_BUDDIES.map((b) => `missing:${b}`), "kind:buddy", "kind:word", "kind:fact", "kind:clue", "kind:screen", "gaps"];
const name = (b) => b[0].toUpperCase() + b.slice(1);

/**
 * CMS-09: every line the app speaks, in one list: buddy lines (shared and each buddy's own),
 * item words, facts and clues from every unit, and the screen lines read to non-readers.
 * Each line shows which buddies have a recording; filter by what's missing for a buddy, by
 * kind or by lines with a gap, or search. Recordings are uploaded per line and buddy (CMS-10).
 */
/**
 * CMS-10: a line's recordings, one per buddy who says it: play, length, upload, replace or
 * remove. Changes go into the draft; children hear them once it's published.
 */
function Recordings({ line, rec, edit, onChange }) {
  const [busy, setBusy] = useState(/** @type {string | null} */ (null));
  const [err, setErr] = useState("");
  const put = async (buddy, file) => {
    setBusy(buddy);
    setErr("");
    try {
      const up = await uploadRecording(file, line.text);
      onChange(await api.setVoice({ line: line.id, buddy, asset: up.id, hash: wordsHash(line.text), seconds: up.seconds }));
    } catch (e) {
      setErr(e.message);
    }
    setBusy(null);
  };
  const remove = async (buddy) => {
    setBusy(buddy);
    setErr("");
    try {
      onChange(await api.setVoice({ line: line.id, buddy }));
    } catch (e) {
      setErr(e.message);
    }
    setBusy(null);
  };
  return (
    <Box sx={{ mt: 1, display: "grid", gap: 1, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }} data-recordings={line.id}>
      {line.buddies.map((b) => {
        const r = rec.recordings[line.id]?.[b];
        const st = recordingState(line, b, rec.recordings);
        const published = JSON.stringify(rec.live[line.id]?.[b] || null) === JSON.stringify(r || null);
        return (
          <Box key={b} data-buddy-rec={b} sx={{ border: `1px solid ${colors.line}`, borderRadius: 4.5, p: 1.25, display: "flex", flexDirection: "column", gap: 0.75 }}>
            <Box sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap" }}>
              <Typography sx={{ fontWeight: 800 }}>{name(b)}</Typography>
              <Pill tone={st === "yes" ? "ok" : "sun"}>{t(`voices.rec.${st}`)}</Pill>
              {!published && <Pill tone="sky">{t("voices.unpublished")}</Pill>}
              {r?.seconds && <Typography sx={{ fontSize: 12, color: "text.secondary" }}>{t("voices.seconds", { n: r.seconds })}</Typography>}
            </Box>
            {r && <audio controls preload="none" src={api.contentAssetUrl(r.asset)} style={{ width: "100%" }} aria-label={t("voices.play", { buddy: name(b) })} />}
            {edit && (
              <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                <Button component="label" size="small" variant={r ? "outlined" : "contained"} disabled={busy === b}>
                  {busy === b ? t("voices.working") : r ? t("voices.replace") : t("voices.upload")}
                  <input hidden type="file" accept="audio/*,.mp3,.m4a,.wav,.ogg,.webm" data-upload={b} onChange={(e) => e.target.files?.[0] && put(b, e.target.files[0])} />
                </Button>
                {r && (
                  <Button size="small" color="error" disabled={busy === b} onClick={() => remove(b)}>
                    {t("voices.remove")}
                  </Button>
                )}
              </Box>
            )}
          </Box>
        );
      })}
      {err && (
        <Typography role="alert" sx={{ color: colors.bad.main, fontWeight: 700, fontSize: 13, gridColumn: "1 / -1" }}>
          {err}
        </Typography>
      )}
      <Typography sx={{ fontSize: 12, color: "text.secondary", gridColumn: "1 / -1" }}>{t("voices.fallback")}</Typography>
    </Box>
  );
}

export default function VoiceLines() {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("all");
  const [more, setMore] = useState(1);
  const me = useStaff();
  const edit = can(me.role, "edit");
  const [rec, setRec] = useState(/** @type {{ recordings: any, live: any }} */ ({ recordings: {}, live: {} }));
  const [open, setOpen] = useState(/** @type {string | null} */ (null));
  useEffect(() => {
    let live = true;
    api.voices().then(
      (d) => live && setRec(d),
      () => {},
    );
    return () => {
      live = false;
    };
  }, []);
  const recordings = rec.recordings;
  const lines = useMemo(() => voiceLines({ scripts: buddyScripts("en"), units: ALL_UNITS_LIST, screens: en }), []);
  const { shown, counts } = findLines(lines, { q, filter, recordings });
  const buddy = filter.startsWith("missing:") ? filter.split(":")[1] : null;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <StaffHead title={t("voices.title")} sub={t("voices.sub", { n: lines.length })} />
      <VoicesTabs />
      <Card sx={{ p: 2, display: "flex", flexDirection: "column", gap: 1.5 }}>
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }} data-testid="voice-counts">
          {VOICE_BUDDIES.map((b) => (
            <Pill key={b} tone={counts[b].recorded === counts[b].total ? "ok" : "sun"}>
              {t("voices.count", { buddy: name(b), done: counts[b].recorded, of: counts[b].total })}
            </Pill>
          ))}
        </Box>
        <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap" }}>
          <TextField
            size="small"
            label={t("voices.search")}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setMore(1);
            }}
            sx={{ flex: "1 1 260px" }}
          />
          <TextField
            size="small"
            select
            label={t("voices.filter")}
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              setMore(1);
            }}
            sx={{ minWidth: 220 }}
          >
            {FILTERS.map((f) => (
              <MenuItem key={f} value={f}>
                {f.startsWith("missing:") ? t("voices.f.missing", { buddy: name(f.split(":")[1]) }) : t(`voices.f.${f.replace(":", ".")}`)}
              </MenuItem>
            ))}
          </TextField>
        </Box>
        <Typography role="status" sx={{ fontSize: 14, color: "text.secondary" }} data-testid="voice-shown">
          {buddy ? t("voices.shownFor", { n: shown.length, buddy: name(buddy), done: counts[buddy].recorded, of: counts[buddy].total }) : t("voices.shown", { n: shown.length })}
        </Typography>
      </Card>

      <Card component="ul" sx={{ listStyle: "none", m: 0, p: 0 }} aria-label={t("voices.title")}>
        {shown.slice(0, PAGE * more).map((l) => (
          <Box
            component="li"
            key={l.id}
            data-line={l.id}
            sx={{ px: 2, py: 1.25, borderBottom: `1px solid ${colors.line}`, display: "flex", gap: 1.5, alignItems: "flex-start", flexWrap: { xs: "wrap", sm: "nowrap" } }}
          >
            <Box sx={{ flex: "1 1 auto", minWidth: 0 }}>
              <Typography
                component="button"
                type="button"
                aria-expanded={open === l.id}
                onClick={() => setOpen(open === l.id ? null : l.id)}
                sx={{ fontWeight: 700, p: 0, border: 0, background: "none", textAlign: "left", cursor: "pointer", font: "inherit", color: "inherit" }}
              >
                {l.text}
              </Typography>
              <Typography sx={{ fontSize: 12, color: "text.secondary", wordBreak: "break-all" }}>
                {t(`voices.kind.${l.kind}`)} · {l.where} · {l.id}
              </Typography>
              {l.gaps.length > 0 && (
                <Typography sx={{ fontSize: 12, color: colors.sun.deep, fontWeight: 700 }} data-gap>
                  {t("voices.gap", { words: l.gaps.join(", ") })}
                </Typography>
              )}
              {open === l.id && <Recordings line={l} rec={rec} edit={edit} onChange={setRec} />}
            </Box>
            <Box sx={{ display: "flex", gap: 1, flexShrink: 0, fontSize: 13 }} aria-label={t("voices.marksLabel")}>
              {VOICE_BUDDIES.map((b) => {
                const st = recordingState(l, b, recordings);
                if (st === "na") return null;
                return (
                  <Box key={b} component="span" data-buddy={b} data-rec={st} title={t(`voices.rec.${st}`)} sx={{ color: st === "yes" ? colors.leaf.deep : st === "old" ? colors.sun.deep : "text.secondary", whiteSpace: "nowrap" }}>
                    {name(b)} {MARK[st]}
                  </Box>
                );
              })}
            </Box>
          </Box>
        ))}
      </Card>
      {shown.length > PAGE * more && (
        <Button variant="outlined" onClick={() => setMore(more + 1)} sx={{ alignSelf: "center" }}>
          {t("voices.more", { n: shown.length - PAGE * more })}
        </Button>
      )}
    </Box>
  );
}
