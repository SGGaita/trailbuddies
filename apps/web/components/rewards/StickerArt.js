"use client";
import Box from "@mui/material/Box";
import { useBrandImage } from "@/lib/brand";
import { missingStickerSvg, stickerSvg } from "@/lib/stickerArt";

/**
 * RWD-07: a sticker's picture, or its empty place when `missing`. Staff can replace the drawn
 * sticker in /admin (Logo & icons → Stickers).
 * @param {{ id: string, size?: number, missing?: boolean }} props
 */
export default function StickerArt({ id, size = 64, missing = false }) {
  const uploaded = useBrandImage(`sticker.${id}`);
  if (uploaded && !missing)
    return <Box component="img" src={uploaded} alt="" draggable={false} sx={{ width: size, height: size, objectFit: "contain", display: "block", borderRadius: "50%" }} />;
  return (
    <Box
      component="svg"
      viewBox="0 0 100 100"
      aria-hidden="true"
      sx={{ width: size, height: size, display: "block", flex: "none" }}
      dangerouslySetInnerHTML={{ __html: missing ? missingStickerSvg() : stickerSvg(id) }}
    />
  );
}
