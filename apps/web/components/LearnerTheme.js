"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useColorScheme } from "@mui/material/styles";
import { ageFrom, isAdult } from "@trailbuddies/domain";
import { useFamily } from "@/lib/store";
import { THEME_STORAGE_KEY } from "@/lib/themeMode";

/** Has a grown-up chosen Light, Dark or Device on this device? */
function chosen() {
  try {
    return Boolean(localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return false;
  }
}

/**
 * ONB-08: an adult learner's screens start in the Deep Navy look. Only when nobody has picked
 * Light, Dark or Device on this device (ACC-08): a choice in Settings always wins. Nothing is
 * stored, so the children's screens stay as they were.
 */
export default function LearnerTheme() {
  const path = usePathname();
  const { colorScheme } = useColorScheme();
  const adult = useFamily((s) => {
    const l = s.learners.find((x) => x.id === s.activeId);
    return Boolean(l && isAdult(ageFrom(l.birth)));
  });
  // The picker (/play) belongs to everyone; the adult's own screens are /play/… after it.
  const own = adult && /^\/play\/.+/.test(path || "");
  useEffect(() => {
    if (!own || chosen()) return;
    const html = document.documentElement;
    html.setAttribute("data-theme", "dark");
    html.dataset.adultLook = "";
    return () => {
      delete html.dataset.adultLook;
      html.setAttribute("data-theme", colorScheme || "light");
    };
  }, [own, colorScheme]);
  return null;
}
