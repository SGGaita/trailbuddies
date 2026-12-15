"use client";
import { useEffect, useState } from "react";
import { useColorScheme } from "@mui/material/styles";
import IconButton from "@mui/material/IconButton";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Tooltip from "@mui/material/Tooltip";
import { t } from "@trailbuddies/i18n";
import Icon from "@/components/Icon";
import { THEME_MODES } from "@/lib/themeMode";

const ICON = { light: "sun", dark: "moon", system: "device" };

/**
 * ACC-08: Light, Dark or Device for this device. `compact` is one icon button that steps through
 * the three (teacher and staff side bars); otherwise a three-way toggle (grown-up Settings).
 * @param {{ compact?: boolean }} props
 */
export default function ThemeModePicker({ compact = false }) {
  const { mode, setMode } = useColorScheme();
  // The stored mode is only known in the browser; render the default until mounted.
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);
  const current = mounted && mode ? mode : "light";

  if (compact) {
    const next = THEME_MODES[(THEME_MODES.indexOf(current) + 1) % THEME_MODES.length];
    const label = `${t("theme.title")}: ${t(`theme.${current}`)}`;
    return (
      <Tooltip title={label}>
        <IconButton aria-label={label} data-theme-mode={current} onClick={() => setMode(next)} sx={{ color: "text.secondary", minWidth: 48, minHeight: 48 }}>
          <Icon name={ICON[current]} size={22} />
        </IconButton>
      </Tooltip>
    );
  }
  return (
    <ToggleButtonGroup
      exclusive
      value={current}
      aria-label={t("theme.title")}
      onChange={(_, v) => v && setMode(v)}
      sx={{ flexWrap: "wrap" }}
    >
      {THEME_MODES.map((m) => (
        <ToggleButton key={m} value={m} sx={{ gap: 1, px: 2, minHeight: 48, fontWeight: 800, textTransform: "none" }}>
          <Icon name={ICON[m]} size={20} />
          {t(`theme.${m}`)}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}
