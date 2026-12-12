"use client";
import Typography from "@mui/material/Typography";
import { colors } from "@trailbuddies/tokens";

/**
 * ACC-08: a section heading as a Soft Lavender pill with Deep Navy text, like the labels on the
 * Trailbuddies brand sheet. It's still a real heading (h2 by default) for screen readers.
 */
export default function SectionLabel({ children, component = "h2", sx, ...rest }) {
  return (
    <Typography
      component={component}
      {...rest}
      sx={{
        alignSelf: "flex-start",
        display: "inline-block",
        width: "fit-content",
        px: 1.75,
        py: 0.5,
        borderRadius: 999,
        bgcolor: colors.lavender,
        color: colors.ink,
        fontFamily: "var(--font-hero), var(--font-display), sans-serif",
        fontWeight: 700,
        fontSize: { xs: 17, sm: 18 },
        lineHeight: 1.3,
        ...sx,
      }}
    >
      {children}
    </Typography>
  );
}
