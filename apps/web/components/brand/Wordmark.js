"use client";
import Box from "@mui/material/Box";
import { colors } from "@trailbuddies/tokens";
import { useBrandImage } from "@/lib/brand";

/**
 * CMS-16: the name in a header. The published wordmark picture, or the name in the brand's
 * colours (Deep Navy "Trail", Playful Purple "buddies") when none is published.
 */
export default function Wordmark({ height = 28, sx }) {
  const src = useBrandImage("wordmark");
  if (src)
    return <Box component="img" src={src} alt="Trailbuddies" data-brand="wordmark" sx={{ height, width: "auto", display: "block", ...sx }} />;
  return (
    <Box
      component="span"
      data-brand="wordmark-text"
      sx={{ fontFamily: "var(--font-hero), var(--font-display), sans-serif", fontWeight: 700, fontSize: height * 0.8, lineHeight: 1, color: colors.ink, ...sx }}
    >
      Trail<Box component="span" sx={{ color: colors.primary.deep }}>buddies</Box>
    </Box>
  );
}
