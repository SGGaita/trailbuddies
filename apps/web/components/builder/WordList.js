"use client";
import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { t } from "@trailbuddies/i18n";
import { canSpell, wordsToCards } from "@trailbuddies/domain";
import { ulid } from "@trailbuddies/sync";
import { Field, inputSx } from "./parts";

/**
 * BLD-05: type or paste a list of words (this week's spellings) and get a card for each.
 * @param {{ have: any[], onAdd: (cards: any[]) => void, onClose: () => void }} props
 */
export default function WordList({ have, onAdd, onClose }) {
  const [text, setText] = useState("");
  const { cards, left } = wordsToCards(text, ulid, have);
  const odd = cards.filter((c) => !canSpell(c.label)).map((c) => c.label);
  return (
    <Dialog open onClose={onClose} fullWidth slotProps={{ paper: { sx: { borderRadius: 5.5, p: 3, maxWidth: 460, gap: 1.5 } } }}>
      <Typography variant="h5" component="h2">
        {t("wordList.title")}
      </Typography>
      <Field label={t("wordList.label")} id="word-list">
        <TextField
          id="word-list"
          multiline
          minRows={6}
          maxRows={12}
          autoFocus
          placeholder={t("wordList.ph")}
          value={text}
          onChange={(e) => setText(e.target.value)}
          slotProps={{ htmlInput: { maxLength: 600, autoCapitalize: "none", spellCheck: true } }}
          sx={inputSx}
        />
      </Field>
      <Box role="status" sx={{ fontSize: 14, color: "text.secondary", minHeight: 21 }}>
        {left > 0 && <div>{t("wordList.left", { n: left })}</div>}
        {odd.length > 0 && <div>{t("wordList.odd", { words: odd.join(", ") })}</div>}
      </Box>
      <Box sx={{ display: "flex", gap: 1.25, justifyContent: "flex-end" }}>
        <Button onClick={onClose}>{t("builder.cancel")}</Button>
        <Button variant="contained" disabled={!cards.length} onClick={() => onAdd(cards)}>
          {cards.length === 1 ? t("wordList.addOne") : t("wordList.add", { n: cards.length })}
        </Button>
      </Box>
    </Dialog>
  );
}
