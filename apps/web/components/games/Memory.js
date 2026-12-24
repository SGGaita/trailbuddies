"use client";
import { useRef, useState } from "react";
import Box from "@mui/material/Box";
import { ItemFace } from "@/components/MediaImage";
import Typography from "@mui/material/Typography";
import { alpha, colors, roles } from "@/lib/tokens";
import { t } from "@trailbuddies/i18n";
import { cardBacks, lookInUse, memoryDeck, rng, withLook } from "@trailbuddies/domain";
import { playSound } from "@/lib/sounds";
import { useFamily } from "@/lib/store";
import { canEdit } from "@/lib/account";
import { LOOKS } from "@/lib/looks";
import LookArt from "@/components/rewards/LookArt";

/** The built-in card back. */
const PLAIN = `repeating-linear-gradient(45deg, ${alpha(roles.surface, 0.18)} 0 10px, transparent 10px 20px)`;
const words = (it) => it.say || it.label;

/**
 * Memory flip (GAM-03): 6 / 8 / 12 cards by band. A match stays face up and the word is
 * said; two that don't match flip back after a second. Card backs bought in the shop can be
 * picked above the cards (RWD-10).
 */
export default function Memory({ unit, learner, seed, say, onDone }) {
  const [deck] = useState(() => memoryDeck(unit.items, learner.band, rng(seed)));
  const [up, setUp] = useState(/** @type {string[]} */ ([]));
  const [found, setFound] = useState(/** @type {string[]} */ ([]));
  const busy = useRef(false);
  const e2e = (() => {
    try {
      return localStorage.getItem("tb_e2e") === "1";
    } catch {
      return false;
    }
  })();
  const pairs = deck.length / 2;
  const updateLearner = useFamily((s) => s.updateLearner);
  const editable = useFamily(canEdit);
  const backs = cardBacks(learner.owned || [], LOOKS);
  const back = lookInUse(learner.room, "cards", learner.owned || [], LOOKS);
  const pickBack = (id) => {
    updateLearner(learner.id, { room: withLook(learner.room, "cards", id) });
    playSound("tap");
    say(id ? t(`look.${id}`) : t("look.plainCards"));
  };

  const flip = (card) => {
    if (busy.current || up.includes(card.key) || found.includes(card.pairId)) return;
    const now = [...up, card.key];
    setUp(now);
    if (now.length < 2) return playSound("game-flip");
    const [a, b] = now.map((k) => deck.find((c) => c.key === k));
    if (a.pairId === b.pairId) {
      const f = [...found, a.pairId];
      setFound(f);
      setUp([]);
      playSound("game-match");
      say(words(a.item));
      if (f.length === pairs) setTimeout(() => onDone(), 700);
    } else {
      busy.current = true;
      setTimeout(() => {
        setUp([]);
        busy.current = false;
      }, 1000);
    }
  };
  const cols = deck.length <= 6 ? 3 : 4;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 1.5, width: "100%" }}>
      {editable && backs.length > 0 && (
        <Box role="group" aria-label={t("look.pickCards")} sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "center", gap: 1 }}>
          <Typography aria-hidden="true" sx={{ fontWeight: 800, width: { xs: "100%", sm: "auto" }, textAlign: "center" }}>
            {t("look.pickCards")}
          </Typography>
          {[{ id: null, name: t("look.plainCards") }, ...backs].map((b) => (
            <Box
              key={b.id || "plain"}
              component="button"
              type="button"
              data-card-back={b.id || "plain"}
              aria-label={b.name}
              aria-pressed={back === b.id}
              onClick={() => pickBack(b.id)}
              sx={{
                width: 56,
                height: 56,
                p: 0,
                overflow: "hidden",
                cursor: "pointer",
                borderRadius: 4,
                border: `4px solid ${back === b.id ? colors.primary.deep : colors.line}`,
                bgcolor: colors.sky.main,
                backgroundImage: PLAIN,
              }}
            >
              {b.id && <LookArt id={b.id} size="100%" />}
            </Box>
          ))}
        </Box>
      )}
      <Typography role="status" sx={{ fontWeight: 800, color: "text.secondary" }}>
        {t("games.flipped", { n: found.length, total: pairs })}
      </Typography>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          gap: { xs: 1, sm: 1.5 },
          width: "100%",
          maxWidth: cols * 150,
        }}
      >
        {deck.map((card) => {
          const open = up.includes(card.key) || found.includes(card.pairId);
          return (
            <Box
              key={card.key}
              component="button"
              type="button"
              onClick={() => flip(card)}
              aria-label={open ? words(card.item) : "Hidden card"}
              aria-pressed={open}
              {...(e2e ? { "data-pair-id": card.pairId } : {})}
              sx={{
                aspectRatio: "1",
                borderRadius: 5,
                border: `3px solid ${found.includes(card.pairId) ? colors.leaf.main : colors.line}`,
                bgcolor: open ? (found.includes(card.pairId) ? colors.leaf.soft : "background.paper") : colors.sky.main,
                backgroundImage: open
                  ? "none"
                  : PLAIN,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                color: "text.primary",
                transition: "background-color .2s",
                p: open || !back ? 0.5 : 0,
                overflow: "hidden",
              }}
              data-back={open ? undefined : back || "plain"}
            >
              {!open && back && <LookArt id={back} size="100%" />}
              {open && (
                <>
                  <Box component="span" sx={{ fontSize: { xs: 38, sm: 52 }, lineHeight: 1 }}>
                    <ItemFace it={card.item} fallback />
                  </Box>
                  <Box component="span" sx={{ fontWeight: 800, fontSize: { xs: 13, sm: 16 } }}>
                    {card.item.label}
                  </Box>
                </>
              )}
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}
