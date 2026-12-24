"use client";
import Box from "@mui/material/Box";
import { useBrandImage } from "@/lib/brand";
import { lookSvg } from "@/lib/lookArt";

/**
 * RWD-10: a memory card back or trail decoration. Staff can replace the drawn one in /admin
 * (Logo & icons → Games and trails).
 * @param {{ id: string, size?: number | string, sx?: object }} props
 */
export default function LookArt({ id, size = 72, sx }) {
  const uploaded = useBrandImage(`look.${id}`);
  const box = { width: size, height: size, display: "block", flex: "none", ...sx };
  if (uploaded)
    return <Box component="img" src={uploaded} alt="" draggable={false} sx={{ objectFit: id.startsWith("cards-") ? "cover" : "contain", ...box }} />;
  return <Box component="svg" viewBox="0 0 100 100" aria-hidden="true" sx={box} dangerouslySetInnerHTML={{ __html: lookSvg(id) }} />;
}
