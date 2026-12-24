"use client";
import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Typography from "@mui/material/Typography";
import { BRAND_SLOTS, BRAND_TYPES, brandProblem, can } from "@trailbuddies/domain";
import { t } from "@trailbuddies/i18n";
import { colors, roles } from "@/lib/tokens";
import { Pill } from "@/components/builder/parts";
import SectionLabel from "@/components/SectionLabel";
import { api } from "@/lib/account";
import { uploadContentPicture } from "@/lib/contentUpload";
import { StaffHead, useStaff } from "./StaffShell";
import { roomThingSvg, surfaceSwatchSvg } from "@/lib/roomArt";
import { stickerSvg } from "@/lib/stickerArt";
import { lookSvg } from "@/lib/lookArt";

/** The size of a picture file before it's prepared, to say early if it's too small. */
async function measure(file) {
  const bmp = await createImageBitmap(file);
  const out = { type: file.type, width: bmp.width, height: bmp.height };
  bmp.close?.();
  return out;
}

/**
 * CMS-16: the logo, wordmark, app icon, splash art and the navigation icons for the children's,
 * grown-ups' and teachers' areas. Each slot shows its picture (or that it's built-in), can be
 * replaced (PNG or WebP, see-through backgrounds kept) or reset. Like everything else in /admin,
 * changes go into the draft, pictures need approval, and they show once the draft is published.
 */
export default function BrandAssets() {
  const me = useStaff();
  const edit = can(me.role, "edit");
  const [data, setData] = useState(/** @type {any} */ (null));
  const [busy, setBusy] = useState(/** @type {string | null} */ (null));
  const [err, setErr] = useState(/** @type {{ slot: string, text: string } | null} */ (null));
  useEffect(() => {
    let live = true;
    api.brand().then(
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

  const upload = (slot, file) =>
    run(slot, async () => {
      const problem = brandProblem(slot, await measure(file));
      if (problem) throw new Error(t(problem, { min: BRAND_SLOTS.find((s) => s.id === slot)?.min }));
      const id = await uploadContentPicture(file, `${t("brand.title")}: ${slotName(slot)}`, { brand: slot });
      return api.setBrand(slot, id);
    });

  const groups = [
    { key: "brand", ids: ["logo", "wordmark", "icon", "splash"] },
    { key: "learner", ids: BRAND_SLOTS.filter((s) => s.id.startsWith("learner.")).map((s) => s.id) },
    { key: "family", ids: BRAND_SLOTS.filter((s) => s.id.startsWith("family.")).map((s) => s.id) },
    { key: "teach", ids: BRAND_SLOTS.filter((s) => s.id.startsWith("teach.")).map((s) => s.id) },
    // RWD-06: replace a drawn room thing with a picture.
    { key: "room", ids: BRAND_SLOTS.filter((s) => s.id.startsWith("room.")).map((s) => s.id) },
    // RWD-07: replace a drawn sticker with a picture.
    { key: "stickers", ids: BRAND_SLOTS.filter((s) => s.id.startsWith("sticker.")).map((s) => s.id) },
    // RWD-10: replace a drawn card back or trail decoration.
    { key: "looks", ids: BRAND_SLOTS.filter((s) => s.id.startsWith("look.")).map((s) => s.id) },
  ];

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <StaffHead title={t("brand.title")} sub={t("brand.sub")} />
      {err && !err.slot && <Typography role="alert">{err.text}</Typography>}
      {data &&
        groups.map((g) => (
          <Box key={g.key} component="section" aria-label={t(`brand.group.${g.key}`)} sx={{ display: "flex", flexDirection: "column", gap: 1.25 }}>
            <SectionLabel>{t(`brand.group.${g.key}`)}</SectionLabel>
            <Box
              component="ul"
              sx={{
                listStyle: "none",
                m: 0,
                p: 0,
                display: "grid",
                gap: 1.5,
                gridTemplateColumns: g.key === "brand" ? { xs: "1fr", md: "1fr 1fr" } : { xs: "1fr 1fr", sm: "repeat(3, 1fr)", lg: "repeat(6, 1fr)" },
              }}
            >
              {g.ids.map((slot) => {
                const cur = data.brand[slot];
                const published = (cur?.asset || null) === (data.live[slot]?.asset || null);
                const waiting = cur && data.assets[cur.asset]?.approval !== "approved";
                const big = g.key === "brand";
                return (
                  <Card component="li" key={slot} data-brand-slot={slot} sx={{ p: 1.5, display: "flex", flexDirection: "column", gap: 1 }}>
                    <Box sx={{ display: "flex", gap: 0.75, alignItems: "center", flexWrap: "wrap" }}>
                      <Typography sx={{ fontWeight: 800, flex: "1 1 auto", fontSize: big ? 16 : 14 }}>{slotName(slot)}</Typography>
                      <Pill tone={cur ? "sky" : "ok"}>{cur ? t("brand.uploaded") : t("brand.builtIn")}</Pill>
                      {waiting && <Pill tone="sun">{t("brand.waiting")}</Pill>}
                      {!published && <Pill tone="sun">{t("voices.unpublished")}</Pill>}
                    </Box>
                    <Box
                      sx={{
                        height: big ? (slot === "splash" ? 160 : 120) : 72,
                        borderRadius: 3.5,
                        display: "grid",
                        placeItems: "center",
                        // A checkerboard shows which parts are see-through.
                        background: `repeating-conic-gradient(${colors.sand} 0 25%, ${roles.surface} 0 50%) 50% / 16px 16px`,
                        border: `1px solid ${colors.line}`,
                        overflow: "hidden",
                      }}
                    >
                      {cur ? (
                        <Box component="img" src={api.contentAssetUrl(cur.asset)} alt="" sx={{ width: "100%", height: "100%", minHeight: 0, objectFit: "contain", display: "block" }} />
                      ) : slot.startsWith("look.") ? (
                        <Box component="svg" viewBox="0 0 100 100" aria-hidden="true" sx={{ width: 64, height: 64 }} dangerouslySetInnerHTML={{ __html: lookSvg(slot.slice(5)) }} />
                      ) : slot.startsWith("sticker.") ? (
                        <Box component="svg" viewBox="0 0 100 100" aria-hidden="true" sx={{ width: 64, height: 64 }} dangerouslySetInnerHTML={{ __html: stickerSvg(slot.slice(8)) }} />
                      ) : slot.startsWith("room.") ? (
                        // The drawn picture that shows until one is uploaded.
                        <Box component="svg" viewBox="0 0 100 100" aria-hidden="true" sx={{ width: 64, height: 64 }} dangerouslySetInnerHTML={{ __html: roomThingSvg(slot.slice(5)) || surfaceSwatchSvg(slot.slice(5)) }} />
                      ) : (
                        <Typography sx={{ color: "text.secondary", fontSize: 13, px: 1, textAlign: "center" }}>{t("brand.builtInLook")}</Typography>
                      )}
                    </Box>
                    {big && <Typography sx={{ fontSize: 13, color: "text.secondary" }}>{t(`brand.help.${slot}`)}</Typography>}
                    {edit && (
                      <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                        <Button component="label" size="small" variant="contained" disabled={busy === slot}>
                          {busy === slot ? t("voices.working") : cur ? t("voices.replace") : t("voices.upload")}
                          <input
                            hidden
                            type="file"
                            accept={BRAND_TYPES.join(",")}
                            data-brand-upload={slot}
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              e.target.value = "";
                              if (f) upload(slot, f);
                            }}
                          />
                        </Button>
                        {cur && (
                          <Button size="small" color="inherit" disabled={busy === slot} onClick={() => run(slot, () => api.setBrand(slot))}>
                            {t("brand.reset")}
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
          </Box>
        ))}
    </Box>
  );
}

/** "logo" → "Logo"; "learner.games" → "Games" (its area is the section heading). */
const slotName = (slot) =>
  slot.startsWith("room.") ? t(`room.thing.${slot.slice(5)}`) : slot.startsWith("sticker.") ? t(`sticker.${slot.slice(8)}`) : slot.startsWith("look.") ? t(`look.${slot.slice(5)}`) : t(`brand.slot.${slot}`);
