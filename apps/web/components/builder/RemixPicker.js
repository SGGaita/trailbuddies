"use client";
import Link from "next/link";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Typography from "@mui/material/Typography";
import { getReadyUnits, getSubjects, getUnit } from "@trailbuddies/content";
import { t } from "@trailbuddies/i18n";
import { colors } from "@trailbuddies/tokens";
import FamilyShell from "@/components/shell/FamilyShell";
import Loading from "@/components/Loading";
import { useFamily, useHydrated } from "@/lib/store";

/**
 * P22 Remix a built-in unit (BLD-12): pick a unit, and it opens in the Lesson Builder as the
 * family's own copy (add camel, take out pig). The built-in unit never changes.
 */
export default function RemixPicker() {
  const ready = useHydrated();
  const family = useFamily((s) => s.family);
  if (!ready) return <Loading />;
  return (
    <FamilyShell title={t("remix.title")} back="/family/create" family={family} active="/family/create" wide>
      <Typography sx={{ color: "text.secondary" }}>{t("remix.intro")}</Typography>
      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr", xl: "1fr 1fr 1fr" }, alignItems: "start" }}>
        {getSubjects().map((s) => {
          const units = getReadyUnits(s.id);
          if (!units.length) return null;
          return (
            <Card key={s.id} sx={{ p: 2, display: "flex", flexDirection: "column", gap: 0.5 }} data-remix-trail={s.id}>
              <Typography component="h2" sx={{ fontWeight: 800, fontSize: 17, mb: 0.5 }}>
                {s.place || s.name}
              </Typography>
              {units.map((u) => {
                const full = getUnit(u.id);
                const emojis = (full?.items || []).slice(0, 5).map((i) => i.emoji).filter(Boolean).join(" ");
                return (
                  <Box key={u.id} sx={{ display: "flex", alignItems: "center", gap: 1, py: 1, borderTop: `1px solid ${colors.line}` }}>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography sx={{ fontWeight: 700 }}>{u.title}</Typography>
                      <Typography sx={{ fontSize: 13, color: "text.secondary", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {t("remix.words", { n: full?.items.length || 0 })} {emojis}
                      </Typography>
                    </Box>
                    <Button
                      component={Link}
                      href={`/family/create/lesson?remix=${encodeURIComponent(u.id)}`}
                      variant="outlined"
                      size="small"
                      aria-label={t("remix.go", { unit: u.title })}
                    >
                      {t("remix.button")}
                    </Button>
                  </Box>
                );
              })}
            </Card>
          );
        })}
      </Box>
    </FamilyShell>
  );
}
