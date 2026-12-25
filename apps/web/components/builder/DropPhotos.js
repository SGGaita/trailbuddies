"use client";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import LinearProgress from "@mui/material/LinearProgress";
import Typography from "@mui/material/Typography";
import { alpha, colors } from "@/lib/tokens";
import { t } from "@trailbuddies/i18n";
import { CARD_LIMITS, labelFromFile, planDrop } from "@trailbuddies/domain";
import { ulid } from "@trailbuddies/sync";
import { preparePhoto, savePhoto, StorageFullError } from "@/lib/media";
import Icon from "@/components/Icon";

const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes("Files");

/**
 * BLD-14: drop image files anywhere on the builder, or choose several at once, and each becomes
 * a card named after its file. Every photo goes through the same steps as a single one: the
 * family's permission, a fresh copy without location data, and the image check on this device.
 * @param {{ count: number, ensureConsent: (scope: "photos") => Promise<boolean>, onCard: (card: any) => void, onDone: (cards: any[]) => void }} props
 */
export default function DropPhotos({ count, ensureConsent, onCard, onDone }) {
  const [over, setOver] = useState(false);
  const [progress, setProgress] = useState(/** @type {null | { n: number, of: number }} */ (null));
  const [notes, setNotes] = useState(/** @type {string[]} */ ([]));
  const file = useRef(/** @type {HTMLInputElement | null} */ (null));
  const working = useRef(false);
  const status = useRef(/** @type {HTMLElement | null} */ (null));

  const add = async (files) => {
    if (working.current || !files.length) return;
    const plan = planDrop(files, count);
    const said = [];
    if (plan.notImages) said.push(t(plan.notImages === 1 ? "drop.notImage" : "drop.notImages", { n: plan.notImages }));
    if (plan.left) said.push(t(plan.left === 1 ? "drop.leftOne" : "drop.left", { n: plan.left, max: CARD_LIMITS.max }));
    setNotes(said);
    if (!plan.take.length) return;
    working.current = true;
    const cards = [];
    let bad = 0;
    let hidden = 0;
    try {
      if (!(await ensureConsent("photos"))) return;
      for (const [i, f] of plan.take.entries()) {
        setProgress({ n: i + 1, of: plan.take.length });
        try {
          const { id: photo, flagged } = await savePhoto(await preparePhoto(f));
          if (flagged) hidden += 1;
          const card = { id: ulid(), label: labelFromFile(f.name), photo };
          cards.push(card);
          onCard(card);
        } catch (err) {
          if (err instanceof StorageFullError) {
            said.push(`${t("builder.full")} ${t("builder.fullSub")}`);
            break;
          }
          bad += 1;
        }
      }
      if (bad) said.push(t(bad === 1 ? "drop.badOne" : "drop.bad", { n: bad }));
      if (hidden) said.push(t(hidden === 1 ? "drop.hiddenOne" : "drop.hidden", { n: hidden }));
      setNotes([...said]);
      onDone(cards);
    } finally {
      working.current = false;
      setProgress(null);
    }
  };

  // The new cards can push these lines off the screen.
  useEffect(() => {
    if (notes.length) status.current?.scrollIntoView({ block: "center" });
  }, [notes]);

  const drop = useEffectEvent((files) => add(files));
  useEffect(() => {
    // The whole page takes files, so there's no small target to hit.
    const onOver = (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
      setOver(true);
    };
    const onLeave = (e) => {
      if (!e.relatedTarget) setOver(false);
    };
    const onDrop = (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      setOver(false);
      drop([...e.dataTransfer.files]);
    };
    window.addEventListener("dragover", onOver);
    window.addEventListener("dragleave", onLeave);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragover", onOver);
      window.removeEventListener("dragleave", onLeave);
      window.removeEventListener("drop", onDrop);
    };
  }, []);

  const full = count >= CARD_LIMITS.max;
  return (
    <>
      <input
        ref={file}
        type="file"
        accept="image/*"
        multiple
        hidden
        data-testid="photos-input"
        onChange={(e) => {
          const files = [...(e.target.files || [])];
          e.target.value = "";
          add(files);
        }}
      />
      {!full && (
        <Button
          variant="outlined"
          disabled={!!progress}
          onClick={() => file.current?.click()}
          startIcon={<Icon name="camera" size={20} />}
          sx={{ borderWidth: 2, minHeight: 52, fontSize: 17, flexWrap: "wrap", "@media (pointer: fine)": { borderStyle: "dashed", minHeight: 84 } }}
        >
          <span>
            {t("drop.choose")}
            <Typography component="span" sx={{ display: "none", fontSize: 13, color: "text.secondary", "@media (pointer: fine)": { display: "block" } }}>
              {t("drop.orDrag")}
            </Typography>
          </span>
        </Button>
      )}
      <Box role="status" ref={status}>
        {progress && (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
            <Typography sx={{ fontWeight: 700, fontSize: 14 }}>{t("drop.adding", progress)}</Typography>
            <LinearProgress aria-hidden="true" variant="determinate" value={(100 * progress.n) / progress.of} sx={{ height: 8, borderRadius: 2 }} />
          </Box>
        )}
        {notes.length > 0 && (
          <Alert severity="warning" onClose={() => setNotes([])} sx={{ borderRadius: 4 }}>
            {notes.map((n) => (
              <div key={n}>{n}</div>
            ))}
          </Alert>
        )}
      </Box>
      {over && (
        <Box
          data-testid="drop-overlay"
          sx={{ position: "fixed", inset: 12, zIndex: 1500, pointerEvents: "none", borderRadius: 5.5, border: `4px dashed ${colors.sky.deep}`, bgcolor: alpha(colors.sky.soft, 0.92), display: "grid", placeItems: "center", textAlign: "center", p: 3 }}
        >
          <Typography sx={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 30 }}>{full ? t("drop.full", { max: CARD_LIMITS.max }) : t("drop.here")}</Typography>
        </Box>
      )}
    </>
  );
}
