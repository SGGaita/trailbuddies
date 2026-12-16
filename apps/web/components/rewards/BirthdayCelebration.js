"use client";
import { useEffect, useEffectEvent } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import Typography from "@mui/material/Typography";
import { t } from "@trailbuddies/i18n";
import { buddyLine } from "@trailbuddies/content";
import { BANDS, BIRTHDAY_EVENT, birthdayNews } from "@trailbuddies/domain";
import { createEvent } from "@trailbuddies/sync";
import { useFamily } from "@/lib/store";
import { speak } from "@/lib/speech";
import { playSound } from "@/lib/sounds";
import Buddy from "@/components/art/Buddy";

const bandName = (id) => BANDS.find((b) => b.id === id)?.name || id;

/**
 * FAM-04: the buddy wishes a happy birthday once a year, the first time the learner opens the
 * map after it. Moving into a new age stage, new subjects start at that stage; subjects already
 * started keep theirs (pinned in learner.bands), so no progress or level changes under them.
 * @param {{ learner: any }} props learnerView
 */
export default function BirthdayCelebration({ learner }) {
  const events = useFamily((s) => s.events);
  const voice = useFamily((s) => s.settings.voice);
  const viewer = useFamily((s) => s.family?.role === "viewer");
  const news = viewer ? null : birthdayNews(learner, events, learner.subjectsStarted || []);
  const vars = news ? { age: news.age, band: bandName(news.band) } : {};
  const line = news ? buddyLine(news.newStage ? "birthday.stage" : "birthday", vars, news.age, learner.voice) : "";
  const announce = useEffectEvent(() => {
    playSound("badge");
    speak(line, { band: learner.band, buddy: learner.buddy, enabled: voice });
  });
  const key = news ? `${learner.id}:${news.age}` : "";
  useEffect(() => {
    if (key) announce();
  }, [key]);
  if (!news) return null;

  const done = () => {
    const st = useFamily.getState();
    if (Object.keys(news.pin).length) st.updateLearner(learner.id, { bands: { ...(learner.bands || {}), ...news.pin } });
    st.record([createEvent(BIRTHDAY_EVENT, learner.id, { age: news.age, band: news.band, newStage: news.newStage })]);
  };
  return (
    <Dialog open onClose={done} aria-labelledby="birthday-title" slotProps={{ paper: { sx: { borderRadius: 5.5, p: { xs: 2.5, sm: 4 }, textAlign: "center", maxWidth: 460 } } }}>
      <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 1.5 }} data-birthday={news.age}>
        <Box aria-hidden="true" sx={{ fontSize: 48, lineHeight: 1 }}>
          🎂
        </Box>
        <Buddy id={learner.buddy} outfit={learner.outfit} mood="cheer" size={120} />
        <Typography id="birthday-title" variant="h4" component="h2">
          {t("birthday.title", { name: learner.name })}
        </Typography>
        <Typography sx={{ fontSize: 18 }}>{line}</Typography>
        {news.newStage && (
          <Typography sx={{ color: "text.secondary" }} data-new-stage={news.band}>
            {t("birthday.stage", { band: bandName(news.band) })}
          </Typography>
        )}
        <Button variant="contained" size="large" onClick={done} autoFocus sx={{ mt: 1 }}>
          {t("birthday.thanks")}
        </Button>
      </Box>
    </Dialog>
  );
}
