"use client";
import Box from "@mui/material/Box";
import { useBrandImage } from "@/lib/brand";
import { roomThingSvg, surfaceSwatchSvg } from "@/lib/roomArt";

/**
 * RWD-06: a treasure room thing's picture. Staff can replace the drawn one in /admin
 * (Logo & icons → Treasure room); the uploaded picture then shows everywhere.
 * @param {{ id: string, size?: number }} props
 */
export default function RoomThingArt({ id, size = 72 }) {
  const uploaded = useBrandImage(`room.${id}`);
  if (uploaded)
    return <Box component="img" src={uploaded} alt="" draggable={false} sx={{ width: size, height: size, objectFit: "contain", display: "block" }} />;
  const svg = roomThingSvg(id) || surfaceSwatchSvg(id);
  return (
    <Box
      component="svg"
      viewBox="0 0 100 100"
      aria-hidden="true"
      sx={{ width: size, height: size, display: "block", flex: "none" }}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
