"use client";
import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Typography from "@mui/material/Typography";
import { SOUND_SLOTS, can } from "@trailbuddies/domain";
import { t } from "@trailbuddies/i18n";
import { colors } from "@trailbuddies/tokens";
import { Pill } from "@/components/builder/parts";
import { api } from "@/lib/account";
import { previewBuiltIn } from "@/lib/sounds";
import { uploadRecording } from "@/lib/voiceUpload";
import { StaffHead, useStaff } from "./StaffShell";
import VoicesTabs from "./VoicesTabs";

/**
 * CMS-11: a slot for each sound the app makes (right, wrong, lesson done, trophy, badge…).
 * Each plays its current sound, says whether it's built-in or an upload, and can be replaced
 * (at most 3 seconds, never too loud) or reset to the built-in one. Changes go into the
 * draft; children hear them once it's published. The family Sounds setting and calm mode
 * still turn every effect off.
 */
export default function SoundEffects() {
  const me = useStaff();
  const edit = can(me.role, "edit");
  const [data, setData] = useState(/** @type {{ sounds: any, live: any } | null} */ (null));
  const [busy, setBusy] = useState(/** @type {string | null} */ (null));
  const [err, setErr] = useState(/** @type {{ slot: string, text: string } | null} */ (null));
  useEffect(() => {
    let live = true;
    api.soundEffects().then(
      (d) => live && setData(d),
      (e) => live && setErr({ slot: "", text: e.message }),
    );
    return () => {
      live = false;
    };
  }, []);

  const run = async (slot, job) => {
    setBusy(slot);
    setErr(null);
    try {
      setData(await job());
    } catch (e) {
      setErr({ slot, text: e.message });
    }
    setBusy(null);
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <StaffHead title={t("sfx.title")} sub={t("sfx.sub")} />
      <VoicesTabs />
      {err && !err.slot && <Typography role="alert">{err.text}</Typography>}
      {data && (
        <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr", lg: "1fr 1fr 1fr" } }}>
          {SOUND_SLOTS.map((slot) => {
            const cur = data.sounds[slot];
            const published = JSON.stringify(cur || null) === JSON.stringify(data.live[slot] || null);
            return (
              <Card component="li" key={slot} data-slot={slot} sx={{ p: 1.75, display: "flex", flexDirection: "column", gap: 1 }}>
                <Box sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap" }}>
                  <Typography sx={{ fontWeight: 800, flex: "1 1 auto" }}>{t(`sfx.slot.${slot}`)}</Typography>
                  <Pill tone={cur ? "sky" : "ok"}>{cur ? t("sfx.upload") : t("sfx.builtIn")}</Pill>
                  {!published && <Pill tone="sun">{t("voices.unpublished")}</Pill>}
                </Box>
                {cur ? (
                  <audio controls preload="none" src={api.contentAssetUrl(cur.asset)} style={{ width: "100%" }} aria-label={t("sfx.play", { slot: t(`sfx.slot.${slot}`) })} />
                ) : (
                  <Button variant="outlined" size="small" onClick={() => previewBuiltIn(slot)} sx={{ alignSelf: "flex-start" }}>
                    {t("sfx.playBuiltIn")}
                  </Button>
                )}
                {edit && (
                  <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                    <Button component="label" size="small" variant="contained" disabled={busy === slot}>
                      {busy === slot ? t("voices.working") : cur ? t("voices.replace") : t("voices.upload")}
                      <input
                        hidden
                        type="file"
                        accept="audio/*,.mp3,.m4a,.wav,.ogg,.webm"
                        data-upload={slot}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) run(slot, async () => api.setSoundEffect(slot, (await uploadRecording(f, slot, { kind: "sound" })).id));
                        }}
                      />
                    </Button>
                    {cur && (
                      <Button size="small" color="inherit" disabled={busy === slot} onClick={() => run(slot, () => api.setSoundEffect(slot))}>
                        {t("sfx.reset")}
                      </Button>
                    )}
                  </Box>
                )}
                {err?.slot === slot && (
                  <Typography role="alert" sx={{ color: colors.bad.main, fontWeight: 700, fontSize: 13 }}>
                    {err.text}
                  </Typography>
                )}
              </Card>
            );
          })}
        </Box>
      )}
    </Box>
  );
}
