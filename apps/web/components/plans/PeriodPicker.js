"use client";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import { t } from "@trailbuddies/i18n";

/** Monthly or yearly prices. @param {{ value: "month" | "year", onChange: (v: "month" | "year") => void }} props */
export default function PeriodPicker({ value, onChange }) {
  return (
    <ToggleButtonGroup exclusive value={value} onChange={(_, v) => v && onChange(v)} aria-label={t("pricing.show")} sx={{ alignSelf: "flex-start" }}>
      <ToggleButton value="month">{t("pricing.monthly")}</ToggleButton>
      <ToggleButton value="year">{t("pricing.yearly")}</ToggleButton>
    </ToggleButtonGroup>
  );
}
