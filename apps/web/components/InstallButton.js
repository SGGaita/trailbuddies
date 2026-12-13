"use client";
import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Typography from "@mui/material/Typography";
import { t } from "@trailbuddies/i18n";
import Icon from "@/components/Icon";
import { promptInstall, useInstall } from "@/lib/install";

/**
 * "Install app": the browser's own prompt where there is one (Android, Chrome, Edge), or the
 * Add to Home Screen steps on iPhone and iPad. Hidden once the app is installed, and where
 * the browser can't install it. `compact` shows just the icon on phones (the picker header).
 */
export default function InstallButton({ variant = "outlined", compact = false, sx }) {
  const state = useInstall();
  const [steps, setSteps] = useState(false);
  if (state === "installed" || state === "none") return null;
  return (
    <>
      <Button
        variant={variant}
        onClick={() => (state === "prompt" ? promptInstall() : setSteps(true))}
        startIcon={<Icon name="download" size={17} />}
        aria-label={t("install.button")}
        data-install={state}
        sx={{ ...(compact && { minWidth: 0, "& .MuiButton-startIcon": { mr: { xs: 0, sm: 1 }, ml: { xs: 0, sm: -0.5 } } }), ...sx }}
      >
        <Box component="span" sx={compact ? { display: { xs: "none", sm: "inline" } } : undefined}>
          {t("install.button")}
        </Box>
      </Button>
      <Dialog open={steps} onClose={() => setSteps(false)} maxWidth="xs" fullWidth slotProps={{ paper: { sx: { borderRadius: 5.5 } } }}>
        <DialogTitle sx={{ fontWeight: 800 }}>{t("install.iosTitle")}</DialogTitle>
        <DialogContent>
          <Box component="ol" sx={{ m: 0, pl: 2.5, display: "flex", flexDirection: "column", gap: 0.75 }}>
            <li>{t("install.ios1")}</li>
            <li>{t("install.ios2")}</li>
            <li>{t("install.ios3")}</li>
          </Box>
          <Typography sx={{ color: "text.secondary", fontSize: 14, mt: 1.5 }}>{t("install.iosNote")}</Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button variant="contained" onClick={() => setSteps(false)}>
            {t("install.ok")}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
