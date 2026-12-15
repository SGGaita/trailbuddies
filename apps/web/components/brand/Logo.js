"use client";
import Box from "@mui/material/Box";
import { alpha, colors, roles } from "@trailbuddies/tokens";
import { useBrandImage } from "@/lib/brand";
import { buddySrc } from "@/lib/art";

const ORDER = ["tumi", "zip", "jumbo", "kiki"];

/**
 * CMS-16: the primary logo (splash and welcome screens). Without a published one: the four
 * buddies over the name, like the brand sheet's logo.
 */
export default function Logo({ width = 320, hop = false }) {
  const src = useBrandImage("logo");
  if (src) return <Box component="img" src={src} alt="Trailbuddies" data-brand="logo" sx={{ width, maxWidth: "90vw", height: "auto", display: "block" }} />;
  const b = width / 4.6;
  return (
    <Box data-brand="logo-built-in" role="img" aria-label="Trailbuddies" sx={{ width, maxWidth: "90vw", display: "flex", flexDirection: "column", alignItems: "center" }}>
      <Box sx={{ display: "flex", alignItems: "flex-end", justifyContent: "center", mb: -1 }}>
        {ORDER.map((id, i) => (
          <Box
            key={id}
            component="img"
            src={buddySrc(id, b)}
            alt=""
            className={hop ? "splash-hop" : undefined}
            style={{ animationDelay: `${i * 120}ms` }}
            sx={{ width: b, height: b, objectFit: "contain", mx: -0.5, filter: `drop-shadow(0 4px 4px ${alpha(colors.ink, 0.2)})` }}
          />
        ))}
      </Box>
      <Box
        sx={{
          fontFamily: "var(--font-hero), var(--font-display), sans-serif",
          fontWeight: 700,
          fontSize: width / 6.4,
          lineHeight: 1,
          color: roles.onAccent,
          WebkitTextStroke: `${Math.max(3, width / 60)}px ${colors.ink}`,
          paintOrder: "stroke fill",
          textShadow: `0 4px 0 ${colors.ink}`,
          letterSpacing: "0.01em",
        }}
      >
        Trail<Box component="span" sx={{ color: colors.sun.main }}>buddies</Box>
      </Box>
    </Box>
  );
}
