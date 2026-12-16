"use client";
import { ThemeProvider } from "@mui/material/styles";
import CssBaseline from "@mui/material/CssBaseline";
import theme from "@/lib/theme";
import { THEME_STORAGE_KEY } from "@/lib/themeMode";
import DataBoot from "@/components/DataBoot";
import AccessBoot from "@/components/AccessBoot";
import Splash from "@/components/brand/Splash";
import LearnerTheme from "@/components/LearnerTheme";

export default function Providers({ children }) {
  return (
    <ThemeProvider theme={theme} modeStorageKey={THEME_STORAGE_KEY} defaultMode="light">
      <CssBaseline />
      <DataBoot />
      <AccessBoot />
      <LearnerTheme />
      {children}
      <Splash />
    </ThemeProvider>
  );
}
