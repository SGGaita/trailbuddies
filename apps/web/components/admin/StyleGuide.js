"use client";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Chip from "@mui/material/Chip";
import LinearProgress from "@mui/material/LinearProgress";
import Switch from "@mui/material/Switch";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useColorScheme } from "@mui/material/styles";
import { art, avatarColors, brand, buddyColors, colors, night, roles, subjectFills } from "@trailbuddies/tokens";
import { colors as themed, roles as themedRoles } from "@/lib/tokens";
import { t } from "@trailbuddies/i18n";
import SectionLabel from "@/components/SectionLabel";
import { Pill } from "@/components/builder/parts";
import { StaffHead } from "./StaffShell";

/** WCAG relative luminance of a #rrggbb colour. */
function lum(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

/** Every #rrggbb value in a token group, with its name. */
function flatten(obj, path) {
  return Object.entries(obj).flatMap(([k, v]) => {
    const p = Array.isArray(obj) ? `${path}[${k}]` : `${path}.${k}`;
    if (typeof v === "string") return /^#[0-9a-f]{6}$/i.test(v) ? [[p, v]] : [];
    return v && typeof v === "object" ? flatten(v, p) : [];
  });
}

/** Merge night values over light ones (night lists only what changes). */
function over(base, top) {
  if (!top) return base;
  const out = Array.isArray(base) ? [...base] : { ...base };
  for (const [k, v] of Object.entries(top)) out[k] = v && typeof v === "object" && !Array.isArray(v) ? over(base[k], v) : v;
  return out;
}

const DARK_TEXT = brand.deepNavy;
const LIGHT_TEXT = brand.warmCream;

function Swatch({ name, value }) {
  const text = ratio(DARK_TEXT, value) >= ratio(LIGHT_TEXT, value) ? DARK_TEXT : LIGHT_TEXT;
  const r = ratio(text, value);
  return (
    <Box data-token={name} sx={{ border: `1px solid ${themed.line}`, borderRadius: 3.5, overflow: "hidden", bgcolor: themedRoles.surface }}>
      <Box sx={{ bgcolor: value, color: text, height: 56, px: 1, display: "flex", alignItems: "flex-end", pb: 0.5, fontSize: 12, fontWeight: 700 }}>
        Aa {r.toFixed(1)}
      </Box>
      <Box sx={{ px: 1, py: 0.75 }}>
        <Typography sx={{ fontSize: 12, fontWeight: 700, wordBreak: "break-word" }}>{name}</Typography>
        <Typography sx={{ fontSize: 12, color: "text.secondary", fontFamily: "var(--font-mono, monospace)" }}>{value}</Typography>
      </Box>
    </Box>
  );
}

function Swatches({ title, sub, list }) {
  return (
    <Box component="section" sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
      <SectionLabel>{title}</SectionLabel>
      {sub && <Typography sx={{ color: "text.secondary", fontSize: 14 }}>{sub}</Typography>}
      <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))" }}>
        {list.map(([n, v]) => (
          <Swatch key={n} name={n} value={v} />
        ))}
      </Box>
    </Box>
  );
}

/**
 * ACC-08: the style guide. Every colour token, role and illustration colour, with its contrast
 * against text, and the shared components in each state. Staff only.
 */
export default function StyleGuide() {
  // Night mode (switch it in the side bar) shows the night values of the themed colours.
  const { colorScheme } = useColorScheme();
  const dark = colorScheme === "dark";
  const pick = (base, key) => (dark ? over(base, night[key]) : base);
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <StaffHead title={t("style.title")} sub={t("style.sub")} />

      <Swatches title={t("style.brand")} list={flatten(brand, "brand")} />
      <Swatches title={t("style.colors")} sub={t("style.colorsSub")} list={flatten(pick(colors, "colors"), "colors")} />
      <Swatches title={t("style.roles")} sub={t("style.rolesSub")} list={flatten(pick(roles, "roles"), "roles")} />
      <Swatches title={t("style.buddies")} list={flatten(pick(buddyColors, "buddyColors"), "buddyColors")} />
      <Swatches title={t("style.avatars")} list={flatten(pick(avatarColors, "avatarColors"), "avatarColors")} />
      <Swatches title={t("style.subjects")} list={flatten(pick(subjectFills, "subjectFills"), "subjectFills")} />

      <Box component="section" sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
        <SectionLabel>{t("style.components")}</SectionLabel>
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center" }}>
          <Button variant="contained">{t("style.primary")}</Button>
          <Button variant="outlined">{t("style.secondary")}</Button>
          <Button>{t("style.text")}</Button>
          <Button variant="contained" disabled>
            {t("style.disabled")}
          </Button>
          <Button variant="contained" color="error">
            {t("style.danger")}
          </Button>
        </Box>
        <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center" }}>
          <Chip label={t("style.chip")} />
          <Chip label={t("style.chipOn")} color="primary" />
          <Chip label={t("style.chipOutlined")} variant="outlined" />
          <Pill tone="ok">ok</Pill>
          <Pill tone="sky">sky</Pill>
          <Pill tone="sun">sun</Pill>
          <Pill tone="bad">bad</Pill>
          <Switch defaultChecked inputProps={{ "aria-label": t("style.switch") }} />
        </Box>
        <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
          <Alert severity="success">{t("style.alertOk")}</Alert>
          <Alert severity="info">{t("style.alertInfo")}</Alert>
          <Alert severity="warning">{t("style.alertWarn")}</Alert>
          <Alert severity="error">{t("style.alertBad")}</Alert>
        </Box>
        <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
          <Card sx={{ p: 2 }}>
            <Typography sx={{ fontWeight: 800 }}>{t("style.card")}</Typography>
            <Typography sx={{ color: "text.secondary" }}>{t("style.cardSub")}</Typography>
            <LinearProgress variant="determinate" value={60} sx={{ mt: 1.5 }} aria-label={t("style.progress")} />
          </Card>
          <TextField label={t("style.input")} defaultValue={t("style.inputValue")} helperText={t("style.inputHelp")} />
        </Box>
      </Box>

      <Swatches title={t("style.art")} sub={t("style.artSub")} list={flatten(art, "art")} />
    </Box>
  );
}
