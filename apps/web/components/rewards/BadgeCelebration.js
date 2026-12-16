"use client";
import { useEffect, useEffectEvent, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { alpha, colors, roles } from "@/lib/tokens";
import { t } from "@trailbuddies/i18n";
import { buddyLine } from "@trailbuddies/content";
import { isSecret } from "@trailbuddies/domain";
import { speak } from "@/lib/speech";
import { mediaUrl } from "@/lib/media";
import { playSound } from "@/lib/sounds";
import Buddy from "@/components/art/Buddy";
import BadgeArt from "./BadgeArt";
import CountUp from "./CountUp";

/** The darkest reward purple: text shadows and button edges on the celebration. */
const REWARD_DARK = roles.celebrate;
const CONFETTI_COLOURS = [colors.sun.main, colors.coral.main, colors.sky.main, colors.berry.main, roles.surface];
/** Fixed confetti layout (no Math.random in render), spread evenly with a little jitter. */
const CONFETTI = Array.from({ length: 36 }, (_, n) => ({
  left: ((n * 37) % 100) + (n % 3) * 0.7,
  delay: ((n * 53) % 150) / 100,
  duration: 2.4 + ((n * 29) % 10) / 10,
  colour: CONFETTI_COLOURS[n % CONFETTI_COLOURS.length],
  tilt: (n * 47) % 360,
}));

/**
 * BDG-03: a full-screen celebration for each new badge, one after another. The buddy says
 * its line, the badge flies off to the badge book and the treasures count up.
 * @param {{ badges: any[], learner: any, voice: boolean, onDone: () => void }} props
 */
export default function BadgeCelebration({ badges, learner, voice, onDone }) {
  const [i, setI] = useState(0);
  const [flying, setFlying] = useState(false);
  const badge = badges[i];
  const upgrade = Boolean(badge?.previousTier);
  // BDG-05: a secret badge gets its own heading, line and the buddy's special dance.
  const secret = !upgrade && isSecret(badge);
  // ONB-08: adults get a calm card, no rays or confetti.
  const calm = Boolean(learner.adult);
  const heading = t(upgrade ? "badges.upgraded" : secret ? "badges.secret" : "badges.new");
  const name = upgrade ? `${badge.name} · ${t(`badges.${badge.tier}`)}` : badge?.name;
  const message = badge?.custom?.note || "";
  const announce = useEffectEvent(() => {
    playSound("badge");
    const line = buddyLine(secret ? "badge.secret" : "badge.earned", { badge: name }, i, learner.voice);
    // BST-01: a grown-up's badge plays their recorded message, or the buddy reads their note.
    const clip = badge.custom?.voice;
    speak(clip || !message ? line : `${line} ${message}`, { band: learner.band, buddy: learner.buddy, enabled: voice });
    if (clip && voice)
      mediaUrl(clip).then((url) => url && setTimeout(() => new Audio(url).play().catch(() => {}), 1800));
  });
  useEffect(() => {
    if (badge) announce();
  }, [i, badge]);
  if (!badge) return null;
  const next = () => {
    if (flying) return; // one badge at a time, even with quick taps
    setFlying(true);
    setTimeout(() => {
      setFlying(false);
      if (i + 1 < badges.length) setI(i + 1);
      else onDone();
    }, 650);
  };
  return (
    <Box
      role="dialog"
      aria-modal="true"
      aria-label={heading}
      sx={{
        position: "fixed",
        inset: 0,
        zIndex: 1400,
        display: "grid",
        placeItems: "center",
        p: 2,
        overflowY: "auto",
        overflowX: "hidden",
        color: roles.onAccent,
        // A solid celebration green, so the screen underneath never shows through: bright
        // behind the badge, deeper where the white text sits.
        // ACC-08: rewards are Playful Purple, like the brand sheet's Buddy Badge.
        bgcolor: colors.berry.deep,
        backgroundImage: `radial-gradient(circle at 50% 34%, ${colors.lavender} 0%, ${colors.berry.main} 30%, ${colors.berry.deep} 70%, ${REWARD_DARK} 100%)`,
      }}
    >
      {!upgrade && !calm && <Box className="badge-rays" aria-hidden="true" />}
      <Box className="conf" aria-hidden="true" sx={calm ? { display: "none" } : undefined}>
        {(upgrade ? CONFETTI.slice(0, 8) : CONFETTI).map((c, n) => (
          <i
            key={n}
            style={{
              left: `${c.left}%`,
              background: c.colour,
              animationDelay: `${c.delay}s`,
              animationDuration: `${c.duration}s`,
              rotate: `${c.tilt}deg`,
            }}
          />
        ))}
      </Box>
      <Box
        sx={{
          position: "relative",
          zIndex: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 2,
          textAlign: "center",
          maxWidth: 440,
        }}
      >
        <Typography
          variant="h4"
          component="h2"
          sx={{ color: roles.onAccent, letterSpacing: ".04em", textShadow: `0 3px 0 ${REWARD_DARK}` }}
        >
          {heading}
        </Typography>
        <Box key={`${badge.id}-${badge.tier}`} className={flying ? "badge-fly" : "starpop"}>
          <BadgeArt badge={badge} size={upgrade ? 96 : 150} />
        </Box>
        <Typography
          sx={{
            fontFamily: "var(--font-display)",
            fontWeight: 800,
            fontSize: 28,
            color: roles.onAccent,
            textShadow: `0 2px 0 ${REWARD_DARK}`,
          }}
        >
          {name}
        </Typography>
        {/* Built-in badges say how they were earned; a grown-up's badge shows their message. */}
        {(badge.how || message) && (
          <Typography
            sx={{
              bgcolor: roles.surface,
              color: colors.ink,
              borderRadius: 5.5,
              px: 2.5,
              py: 1.25,
              fontWeight: 700,
              boxShadow: `0 4px 0 ${REWARD_DARK}`,
            }}
          >
            {badge.how || `“${message}”`}
          </Typography>
        )}
        {badge.payout > 0 && (
          <Box
            sx={{
              bgcolor: roles.surface,
              color: colors.ink,
              border: `2px solid ${colors.sun.main}`,
              borderRadius: 999,
              px: 2,
              py: 0.75,
              fontFamily: "var(--font-display)",
              fontWeight: 800,
              fontSize: 22,
            }}
          >
            💎 <CountUp value={badge.payout} prefix="+" />
          </Box>
        )}
        <Box
          sx={{
            display: "grid",
            placeItems: "center",
            width: 118,
            height: 118,
            borderRadius: "50%",
            bgcolor: alpha(roles.surface, 0.28),
          }}
        >
          <Box key={`${badge.id}-dance`} className={secret ? "buddy-dance" : undefined} data-dance={secret ? "yes" : undefined}>
            <Buddy id={learner.buddy} outfit={learner.outfit} mood="cheer" size={90} />
          </Box>
        </Box>
        <Button
          variant="contained"
          size="large"
          onClick={next}
          autoFocus
          sx={{
            minWidth: 200,
            bgcolor: roles.surface,
            color: colors.berry.deep,
            boxShadow: `0 4px 0 ${REWARD_DARK}`,
            "&:hover": { bgcolor: colors.berry.soft, boxShadow: `0 4px 0 ${REWARD_DARK}` },
          }}
        >
          {i + 1 < badges.length ? t("lesson.next") : t("badges.toBook")}
        </Button>
      </Box>
    </Box>
  );
}
