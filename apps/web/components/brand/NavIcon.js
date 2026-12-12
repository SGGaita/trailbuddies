"use client";
import Box from "@mui/material/Box";
import { useBrandImage } from "@/lib/brand";

/**
 * CMS-16: a menu icon. The one staff published for this slot ("learner.games", "family.home"…),
 * or the built-in icon passed as children.
 */
export default function NavIcon({ slot, size, children }) {
  const src = useBrandImage(slot);
  if (!src) return children;
  return <Box component="img" src={src} alt="" aria-hidden="true" data-nav-icon={slot} sx={{ width: size, height: size, objectFit: "contain", display: "block" }} />;
}
