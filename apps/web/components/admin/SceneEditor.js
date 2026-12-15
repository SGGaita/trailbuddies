"use client";
import { useRef, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { assetSrc } from "@trailbuddies/content";
import { hotspotBox, hotspotFromCorners, hotspotFromDrag, nameHotspot, newScene, uploadAssetEntry, uploadedMediaId } from "@trailbuddies/domain";
import { t } from "@trailbuddies/i18n";
import { alpha, colors, roles } from "@trailbuddies/tokens";
import { ChoiceChip, Pill } from "@/components/builder/parts";
import { api } from "@/lib/account";
import { uploadContentPicture } from "@/lib/contentUpload";

const TOOLS = ["rect", "circle", "polygon"];

/** Where a scene's picture comes from in the editor (uploads aren't approved yet, so ask the API). */
function srcFor(imageId, manifest) {
  const a = manifest.assets.find((x) => x.id === imageId);
  if (!a) return null;
  const up = uploadedMediaId(a);
  return up ? api.contentAssetUrl(up) : assetSrc(a);
}

/** The outline of a hotspot, drawn over the picture (viewBox in %). */
function Outline({ h, on }) {
  const stroke = on ? colors.sun.deep : roles.surface;
  const common = { fill: on ? alpha(colors.sun.main, 0.33) : alpha(roles.surface, 0.2), stroke, strokeWidth: 0.5, vectorEffect: "non-scaling-stroke" };
  if (h.shape === "polygon") return <polygon points={h.points.map((p) => p.join(",")).join(" ")} {...common} style={{ strokeWidth: 3 }} />;
  const b = hotspotBox(h);
  if (h.shape === "circle") return <ellipse cx={b.left + b.width / 2} cy={b.top + b.height / 2} rx={b.width / 2} ry={b.height / 2} {...common} style={{ strokeWidth: 3 }} />;
  return <rect x={b.left} y={b.top} width={b.width} height={b.height} {...common} style={{ strokeWidth: 3 }} />;
}

/**
 * LES-21 part 2: draw scene-hunt pictures in /admin. Pick or upload a wide picture, then drag a
 * box or circle (or click the corners of a polygon) over each thing, name it and link it to an
 * item, or leave it as a name only ("bench") so the buddy can say what was tapped.
 * @param {{ unit: any, manifest: any, edit: boolean, errors: string[], onChange: (scenes: any[] | undefined) => void, onAsset: (asset: any, uploadId?: string) => void }} props
 */
export default function SceneEditor({ unit, manifest, edit, errors, onChange, onAsset }) {
  const scenes = unit.scenes || [];
  const [open, setOpen] = useState(0);
  const [tool, setTool] = useState(/** @type {"rect" | "circle" | "polygon"} */ ("rect"));
  const [drag, setDrag] = useState(/** @type {null | { a: number[], b: number[] }} */ (null));
  const [corners, setCorners] = useState(/** @type {number[][]} */ ([]));
  const [sel, setSel] = useState(/** @type {string | null} */ (null));
  const [busy, setBusy] = useState("");
  const box = useRef(/** @type {HTMLDivElement | null} */ (null));
  const scene = scenes[Math.min(open, scenes.length - 1)];
  const pictures = manifest.assets.filter((a) => a.kind === "image");

  const setScene = (patch) => onChange(scenes.map((s) => (s === scene ? { ...s, ...patch } : s)));
  const setHotspots = (hotspots) => setScene({ hotspots });
  const ids = scene ? scene.hotspots.map((h) => h.id) : [];
  const at = (e) => {
    const r = box.current.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100];
  };

  const add = (imageId) => {
    if (!imageId) return;
    onChange([...scenes, newScene(imageId, scenes.map((s) => s.id))]);
    setOpen(scenes.length);
  };
  const upload = async (file) => {
    if (!file) return;
    setBusy(t("cms.pic.checking"));
    try {
      const id = await uploadContentPicture(file, `${unit.title} scene`, { scene: true });
      const asset = uploadAssetEntry(id);
      onAsset(asset, id);
      onChange([...scenes, newScene(asset.id, scenes.map((s) => s.id))]);
      setOpen(scenes.length);
      setBusy("");
    } catch (e) {
      setBusy(e.message);
    }
  };

  const down = (e) => {
    if (!edit || tool === "polygon") return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const p = at(e);
    setDrag({ a: p, b: p });
  };
  const move = (e) => drag && setDrag({ ...drag, b: at(e) });
  const up = () => {
    if (!drag) return;
    const h = hotspotFromDrag(tool === "circle" ? "circle" : "rect", drag.a, drag.b, ids);
    setDrag(null);
    if (h) {
      setHotspots([...scene.hotspots, h]);
      setSel(h.id);
    }
  };
  const click = (e) => {
    if (!edit || tool !== "polygon") return;
    setCorners([...corners, at(e)]);
  };
  const finishPolygon = () => {
    const h = hotspotFromCorners(corners, ids);
    setCorners([]);
    if (h) {
      setHotspots([...scene.hotspots, h]);
      setSel(h.id);
    }
  };
  const setHotspot = (h, patch) => setHotspots(scene.hotspots.map((x) => (x === h ? patch : x)));

  const src = scene && srcFor(scene.image, manifest);
  const waiting = scene && uploadedMediaId(manifest.assets.find((a) => a.id === scene.image));
  const preview = drag && hotspotFromDrag(tool === "circle" ? "circle" : "rect", drag.a, drag.b, ids);

  return (
    <Card sx={{ p: 2.25, display: "flex", flexDirection: "column", gap: 1.5 }} data-testid="scenes">
      <Typography component="h2" sx={{ fontWeight: 800, fontSize: 18 }}>
        {t("cms.scenes", { n: scenes.length })}
      </Typography>
      <Typography sx={{ fontSize: 13, color: "text.secondary", mt: -1 }}>{t("cms.scenesNote")}</Typography>

      {scenes.length > 1 && (
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }} role="group" aria-label={t("cms.scenes", { n: scenes.length })}>
          {scenes.map((s, i) => (
            <ChoiceChip key={s.id} on={s === scene} onClick={() => setOpen(i)}>
              {s.id}
            </ChoiceChip>
          ))}
        </Box>
      )}

      {scene && (
        <>
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center" }}>
            <TextField size="small" label={t("cms.scene.alt")} value={scene.alt} disabled={!edit} onChange={(e) => setScene({ alt: e.target.value })} sx={{ flex: "1 1 320px" }} />
            {waiting && <Pill tone="sun">{t("cms.pic.waiting")}</Pill>}
            {edit && (
              <Button color="error" size="small" onClick={() => onChange(scenes.length > 1 ? scenes.filter((s) => s !== scene) : undefined)}>
                {t("cms.scene.remove")}
              </Button>
            )}
          </Box>

          {edit && (
            <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center" }} role="group" aria-label={t("cms.scene.tool")}>
              {TOOLS.map((k) => (
                <ChoiceChip
                  key={k}
                  on={tool === k}
                  onClick={() => {
                    setTool(k);
                    setCorners([]);
                  }}
                >
                  {t(`cms.scene.tool.${k}`)}
                </ChoiceChip>
              ))}
              {tool === "polygon" && (
                <Button size="small" variant="outlined" disabled={corners.length < 3} onClick={finishPolygon}>
                  {t("cms.scene.finish", { n: corners.length })}
                </Button>
              )}
              <Typography sx={{ fontSize: 13, color: "text.secondary" }}>{t(`cms.scene.how.${tool}`)}</Typography>
            </Box>
          )}

          <Box
            ref={box}
            data-testid="scene-canvas"
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onClick={click}
            sx={{
              position: "relative",
              width: "100%",
              maxWidth: 900,
              aspectRatio: "16 / 10",
              borderRadius: 4.5,
              overflow: "hidden",
              bgcolor: colors.sand,
              cursor: edit ? "crosshair" : "default",
              touchAction: "none",
              userSelect: "none",
            }}
          >
            {src && <Box component="img" src={src} alt={scene.alt} draggable={false} sx={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", pointerEvents: "none" }} />}
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}>
              {scene.hotspots.map((h) => (
                <Outline key={h.id} h={h} on={h.id === sel} />
              ))}
              {preview && <Outline h={preview} on />}
              {corners.length > 0 && <polyline points={corners.map((p) => p.join(",")).join(" ")} fill="none" stroke={colors.sun.deep} strokeWidth={3} vectorEffect="non-scaling-stroke" />}
            </svg>
          </Box>

          <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gap: 1, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
            {scene.hotspots.map((h) => (
              <Box
                component="li"
                key={h.id}
                data-hotspot-row={h.id}
                onFocus={() => setSel(h.id)}
                onMouseEnter={() => setSel(h.id)}
                sx={{ display: "flex", gap: 1, alignItems: "center", border: `2px solid ${h.id === sel ? colors.sun.main : colors.line}`, borderRadius: 4.5, p: 1 }}
              >
                <TextField size="small" label={t("cms.scene.name")} value={h.label} disabled={!edit} onChange={(e) => setHotspot(h, nameHotspot(h, e.target.value, ids))} sx={{ flex: 1 }} />
                <TextField
                  size="small"
                  select
                  label={t("cms.scene.shows")}
                  value={h.item || ""}
                  disabled={!edit}
                  onChange={(e) => {
                    const { item: _drop, ...rest } = h;
                    setHotspot(h, e.target.value ? { ...rest, item: e.target.value } : rest);
                  }}
                  sx={{ minWidth: 150 }}
                >
                  <MenuItem value="">{t("cms.scene.nameOnly")}</MenuItem>
                  {unit.items.map((it) => (
                    <MenuItem key={it.id} value={it.id}>
                      {it.label}
                    </MenuItem>
                  ))}
                </TextField>
                {edit && (
                  <Button size="small" color="error" onClick={() => setHotspots(scene.hotspots.filter((x) => x !== h))} aria-label={t("cms.scene.delete", { name: h.label || h.id })}>
                    {t("cms.remove")}
                  </Button>
                )}
              </Box>
            ))}
          </Box>
        </>
      )}

      {edit && (
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center", bgcolor: colors.sand, borderRadius: 4.5, p: 1.25 }}>
          <Button component="label" variant="contained" size="small">
            {t("cms.scene.upload")}
            <input hidden type="file" accept="image/*" data-testid="scene-file" onChange={(e) => upload(e.target.files?.[0])} />
          </Button>
          {pictures.length > 0 && (
            <TextField size="small" select label={t("cms.scene.usePicture")} value="" onChange={(e) => add(e.target.value)} sx={{ minWidth: 220, bgcolor: "background.paper" }}>
              {pictures.map((a) => (
                <MenuItem key={a.id} value={a.id}>
                  {a.id}
                </MenuItem>
              ))}
            </TextField>
          )}
          {busy && <Typography sx={{ fontSize: 13 }}>{busy}</Typography>}
        </Box>
      )}
      {errors.length > 0 && (
        <Box role="alert" sx={{ color: colors.bad.main, fontWeight: 700, fontSize: 13 }}>
          {errors.join(" · ")}
        </Box>
      )}
    </Card>
  );
}
