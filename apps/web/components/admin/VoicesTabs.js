"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Box from "@mui/material/Box";
import { t } from "@trailbuddies/i18n";
import { ChoiceChip } from "@/components/builder/parts";

/** Voice lines and Sound effects, the two pages under Voices & sounds (CMS-09, CMS-11). */
export default function VoicesTabs() {
  const path = usePathname();
  const tabs = [
    ["/admin/voices", "voices.tab.lines"],
    ["/admin/voices/sounds", "voices.tab.sounds"],
  ];
  return (
    <Box component="nav" aria-label={t("staff.navItem.voices")} sx={{ display: "flex", gap: 1 }}>
      {tabs.map(([href, key]) => (
        <Link key={href} href={href} style={{ textDecoration: "none" }} aria-current={path === href ? "page" : undefined}>
          <ChoiceChip on={path === href}>{t(key)}</ChoiceChip>
        </Link>
      ))}
    </Box>
  );
}
