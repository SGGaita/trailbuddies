"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { colors } from "@trailbuddies/tokens";
import { t } from "@trailbuddies/i18n";
import { builtInBadges, buddyLine } from "@trailbuddies/content";
import { earnedCustom, isSecret } from "@trailbuddies/domain";
import { useFamily, useHydrated, useLearner } from "@/lib/store";
import { speak } from "@/lib/speech";
import LearnerShell from "@/components/shell/LearnerShell";
import BadgeArt from "@/components/rewards/BadgeArt";
import Loading from "@/components/Loading";
import SectionLabel from "@/components/SectionLabel";

const ORDER = ["learning", "mastery", "effort", "consistency", "exploration", "hidden"];
const TITLES = {
  learning: "Learning",
  mastery: "Mastery",
  effort: "Effort",
  consistency: "Every day",
  exploration: "Exploring",
  hidden: t("badges.secrets"),
};

/**
 * C20 Badge book (BDG-02): every badge, earned ones in colour, the rest as silhouettes.
 * Tap any badge to hear how to earn it.
 */
export default function BadgeBook() {
  const ready = useHydrated();
  const learner = useLearner();
  const voice = useFamily((s) => s.settings.voice);
  const goal = useFamily((s) => s.settings.goal);
  const router = useRouter();
  useEffect(() => {
    if (ready && !learner) router.replace("/play");
  }, [ready, learner, router]);
  if (!ready || !learner) return <Loading />;
  const earned = new Set(learner.badges);
  // CMS-08: a retired badge stays in the book only for children who earned it.
  const shown = builtInBadges.filter((b) => !b.retired || earned.has(b.id));
  // BDG-07: badges grown-ups made, from the design they were earned with; hidden ones stay out.
  const mine = earnedCustom(learner);
  const hear = (b) =>
    speak(`${b.name}. ${b.how}.`, { band: learner.band, buddy: learner.buddy, enabled: voice });

  return (
    <LearnerShell learner={learner} title={t("badges.title")} back="/play/map" active="/play/more/badges" goal={goal}>
      <Box sx={{ px: { xs: 1.5, sm: 3.25 }, py: { xs: 1.5, sm: 2.25 }, display: "flex", flexDirection: "column", gap: 2.5 }}>
        <Typography sx={{ fontWeight: 800, color: "text.secondary" }}>
          {t("badges.earned", { n: earned.size, total: shown.length })}
        </Typography>
        {mine.length > 0 && (
          <Box component="section" aria-label={t("badges.fromGrownUps")}>
            <SectionLabel sx={{ mb: 1 }}>
              {t("badges.fromGrownUps")}
            </SectionLabel>
            <Box sx={grid}>
              {mine.map((b) => (
                <Box
                  key={b.id}
                  component="button"
                  type="button"
                  data-earned="yes"
                  data-custom={b.name}
                  onClick={() => hear({ name: b.name, how: b.note || t("badges.fromAGrownUp") })}
                  aria-label={`${b.name}. ${t("badges.hear", { name: b.name })}`}
                  sx={{ ...tile, border: `2px solid ${colors.sun.main}` }}
                >
                  <BadgeArt badge={b} size={76} />
                  <Typography sx={{ fontWeight: 800, lineHeight: 1.2 }}>{b.name}</Typography>
                </Box>
              ))}
            </Box>
          </Box>
        )}
        {ORDER.filter((cat) => shown.some((b) => b.category === cat)).map((cat) => (
          <Box key={cat} component="section" aria-label={TITLES[cat]}>
            <SectionLabel sx={{ mb: 1 }}>
              {TITLES[cat]}
            </SectionLabel>
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", sm: "repeat(3, minmax(0, 1fr))", lg: "repeat(5, minmax(0, 1fr))" },
                gap: { xs: 1.25, sm: 1.75 },
              }}
            >
              {shown
                .filter((b) => b.category === cat)
                .map((b) => {
                  const has = earned.has(b.id);
                  // BDG-05: a secret badge is a mystery until it's found.
                  if (isSecret(b) && !has)
                    return (
                      <Box
                        key={b.id}
                        component="button"
                        type="button"
                        data-earned="no"
                        data-secret="yes"
                        onClick={() =>
                          speak(buddyLine("badge.secret-hint", {}, b.id.length, learner.voice), {
                            band: learner.band,
                            buddy: learner.buddy,
                            enabled: voice,
                          })
                        }
                        aria-label={t("badges.secretHow")}
                        sx={secretTile}
                      >
                        <Box aria-hidden="true" sx={mystery}>
                          ?
                        </Box>
                        <Typography sx={{ fontWeight: 800, lineHeight: 1.2 }}>{t("badges.secretName")}</Typography>
                        <Typography sx={{ fontSize: 13, color: "text.secondary", lineHeight: 1.25 }}>{t("badges.secretHow")}</Typography>
                      </Box>
                    );
                  const tier = has ? learner.badgeTiers[b.id] || b.tier : b.tier;
                  const nextTier = b.upgrades && has && { bronze: "silver", silver: "gold" }[tier];
                  const how = nextTier
                    ? t("badges.nextTier", { tier: t(`badges.${nextTier}`), how: b.upgrades[nextTier].how })
                    : b.upgrades?.[tier]?.how || b.how;
                  const name = b.upgrades ? `${b.name} · ${t(`badges.${tier}`)}` : b.name;
                  return (
                    <Box
                      key={b.id}
                      component="button"
                      type="button"
                      onClick={() => hear({ name, how })}
                      aria-label={`${name}${has ? "" : ", not earned yet"}. ${t("badges.hear", { name: b.name })}`}
                      data-earned={has ? "yes" : "no"}
                      sx={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: 0.75,
                        p: 1.75,
                        bgcolor: has ? colors.berry.soft : "background.paper",
                        border: `2px solid ${has ? colors.sun.main : colors.line}`,
                        borderRadius: 4.5,
                        cursor: "pointer",
                        color: "text.primary",
                        textAlign: "center",
                      }}
                    >
                      <BadgeArt badge={{ ...b, tier }} earned={has} size={76} />
                      <Typography sx={{ fontWeight: 800, lineHeight: 1.2 }}>{name}</Typography>
                      <Typography sx={{ fontSize: 13, color: "text.secondary", lineHeight: 1.25 }}>{how}</Typography>
                    </Box>
                  );
                })}
            </Box>
          </Box>
        ))}
      </Box>
    </LearnerShell>
  );
}

const grid = {
  display: "grid",
  gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", sm: "repeat(3, minmax(0, 1fr))", lg: "repeat(5, minmax(0, 1fr))" },
  gap: { xs: 1.25, sm: 1.75 },
};
const tile = {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: 0.75,
  p: 1.75,
  bgcolor: "background.paper",
  borderRadius: 4.5,
  cursor: "pointer",
  color: "text.primary",
  textAlign: "center",
};

const secretTile = {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: 0.75,
  p: 1.75,
  bgcolor: "background.paper",
  border: `2px dashed ${colors.line}`,
  borderRadius: 4.5,
  cursor: "pointer",
  color: "text.primary",
  textAlign: "center",
};
const mystery = {
  display: "grid",
  placeItems: "center",
  width: 76,
  height: 76,
  borderRadius: "50%",
  bgcolor: colors.line,
  color: "text.secondary",
  fontFamily: "var(--font-display)",
  fontWeight: 800,
  fontSize: 40,
};
