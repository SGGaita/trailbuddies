"use client";
import Link from "next/link";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import LinearProgress from "@mui/material/LinearProgress";
import Typography from "@mui/material/Typography";
import { t } from "@trailbuddies/i18n";
import { albumProgress } from "@trailbuddies/domain";
import { colors, roles } from "@/lib/tokens";
import { ALBUMS, stickerName } from "@/lib/albums";
import StickerArt from "@/components/rewards/StickerArt";

/**
 * RWD-07 sticker albums in the treasure room: 12 places per album, filled by the packs the
 * learner bought. A full album gets a gold border and a "complete" ribbon; no treasures, so
 * there's nothing to keep buying for.
 * @param {{ owned: string[] }} props
 */
export default function StickerAlbums({ owned }) {
  const progress = albumProgress(ALBUMS, owned);
  return (
    <Box component="section" id="albums" aria-labelledby="albums-title" sx={{ px: { xs: 1.5, sm: 2.5 }, pb: 3, display: "flex", flexDirection: "column", gap: 1.5 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
        <Typography id="albums-title" component="h2" sx={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 22 }}>
          {t("album.title")}
        </Typography>
        <Button component={Link} href="/play/more/shop?tab=stickers" variant="outlined" size="small" sx={{ borderWidth: 2 }}>
          {t("album.shop")}
        </Button>
      </Box>
      <Typography sx={{ color: "text.secondary", fontSize: 14 }}>{t("album.noRandom")}</Typography>
      <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", md: "repeat(3, minmax(0, 1fr))" } }}>
        {ALBUMS.map((a, i) => {
          const p = progress[i];
          return (
            <Box
              key={a.id}
              data-album={a.id}
              data-full={p.full ? "true" : "false"}
              sx={{
                p: 1.5,
                borderRadius: 4.5,
                bgcolor: roles.surface,
                border: `3px solid ${p.full ? colors.sun.main : colors.line}`,
                boxShadow: p.full ? `0 0 0 3px ${colors.sun.soft}` : "none",
                display: "flex",
                flexDirection: "column",
                gap: 1,
              }}
            >
              <Box sx={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 1 }}>
                <Typography component="h3" sx={{ fontWeight: 800, fontSize: 18 }}>
                  {a.name}
                </Typography>
                <Typography sx={{ fontWeight: 700, color: "text.secondary", fontSize: 14 }} data-count={p.have.length}>
                  {p.full ? `⭐ ${t("album.complete")}` : t("album.count", { n: p.have.length, total: p.total })}
                </Typography>
              </Box>
              <LinearProgress
                variant="determinate"
                value={(p.have.length / p.total) * 100}
                aria-label={t("album.count", { n: p.have.length, total: p.total })}
                sx={{ height: 10, borderRadius: 1.25, bgcolor: colors.sand, "& .MuiLinearProgress-bar": { bgcolor: p.full ? colors.sun.main : colors.leaf.main } }}
              />
              <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 0.5 }}>
                {a.stickers.map((id) => {
                  const has = p.have.includes(id);
                  return (
                    <Box component="li" key={id} data-sticker={id} data-have={has ? "true" : "false"} aria-label={has ? stickerName(id) : t("album.missing")} sx={{ "& > *": { width: "100% !important", height: "auto !important" } }}>
                      <StickerArt id={id} size={56} missing={!has} />
                    </Box>
                  );
                })}
              </Box>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}
