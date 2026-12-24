"use client";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import IconButton from "@mui/material/IconButton";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { colors } from "@/lib/tokens";
import { t } from "@trailbuddies/i18n";
import { LIMITS, QUIZ } from "@trailbuddies/domain";
import { ulid } from "@trailbuddies/sync";
import Icon from "@/components/Icon";
import { CardPic, Field, inputSx } from "./parts";

/** A card as a toggle: used to pick a question's answers and then the right one. */
function CardToggle({ card, on, role, label, disabled, onClick }) {
  return (
    <Box
      component="button"
      type="button"
      {...(role === "radio" ? { role, "aria-checked": on } : { "aria-pressed": on })}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      sx={{
        width: 84,
        p: 0.75,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 0.5,
        borderRadius: 4,
        border: `3px solid ${on ? (role === "radio" ? colors.leaf.main : colors.primary.deep) : colors.line}`,
        bgcolor: on ? (role === "radio" ? colors.leaf.soft : colors.primary.soft) : "background.paper",
        color: "text.primary",
        font: "inherit",
        cursor: "pointer",
        "&:disabled": { opacity: 0.45, cursor: "default" },
      }}
    >
      <CardPic card={card} size={48} />
      <Typography component="span" noWrap sx={{ fontSize: 13, fontWeight: 700, maxWidth: "100%" }}>
        {card.label}
      </Typography>
    </Box>
  );
}

/**
 * BLD-05 Quiz: the grown-up's questions, asked in this order. Each has 2 to 4 of the lesson's
 * cards as answers, one of them right.
 * @param {{ cards: any[], quiz: any[], onChange: (quiz: any[]) => void }} props
 */
export default function QuizMaker({ cards, quiz, onChange }) {
  const patch = (id, p) => onChange(quiz.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const toggle = (x, cardId) => {
    const answers = x.answers.includes(cardId) ? x.answers.filter((a) => a !== cardId) : [...x.answers, cardId];
    patch(x.id, { answers, right: answers.includes(x.right) ? x.right : "" });
  };
  return (
    <Box component="section" aria-label={t("quizMaker.title")} sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
      <Typography component="h2" sx={{ fontWeight: 800, fontSize: 15 }}>
        {t("quizMaker.title")}
      </Typography>
      {quiz.map((x, i) => {
        const chosen = x.answers.map((a) => cards.find((c) => c.id === a)).filter(Boolean);
        return (
          <Card key={x.id} data-question={i + 1} sx={{ p: 1.75, display: "flex", flexDirection: "column", gap: 1.25 }}>
            <Box sx={{ display: "flex", alignItems: "flex-end", gap: 1 }}>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Field label={t("quizMaker.question", { n: i + 1 })} id={`quiz-${x.id}`}>
                  <TextField
                    id={`quiz-${x.id}`}
                    placeholder={t("quizMaker.questionPh")}
                    value={x.q}
                    onChange={(e) => patch(x.id, { q: e.target.value })}
                    slotProps={{ htmlInput: { maxLength: LIMITS.question } }}
                    sx={inputSx}
                  />
                </Field>
              </Box>
              <IconButton
                aria-label={t("quizMaker.remove", { n: i + 1 })}
                onClick={() => onChange(quiz.filter((y) => y.id !== x.id))}
                sx={{ width: 48, height: 48, border: `1.5px solid ${colors.line}`, color: "text.primary" }}
              >
                <Icon name="x" size={18} />
              </IconButton>
            </Box>
            <Typography sx={{ fontWeight: 700, fontSize: 14 }}>{t("quizMaker.answers")}</Typography>
            <Box role="group" aria-label={t("quizMaker.answers")} sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
              {cards.map((c) => {
                const on = x.answers.includes(c.id);
                return (
                  <CardToggle
                    key={c.id}
                    card={c}
                    on={on}
                    label={c.label}
                    disabled={!on && x.answers.length >= QUIZ.answers.max}
                    onClick={() => toggle(x, c.id)}
                  />
                );
              })}
            </Box>
            {chosen.length >= QUIZ.answers.min && (
              <>
                <Typography sx={{ fontWeight: 700, fontSize: 14 }}>{t("quizMaker.right")}</Typography>
                <Box role="radiogroup" aria-label={t("quizMaker.right")} sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
                  {chosen.map((c) => (
                    <CardToggle key={c.id} card={c} role="radio" on={x.right === c.id} label={c.label} onClick={() => patch(x.id, { right: c.id })} />
                  ))}
                </Box>
              </>
            )}
          </Card>
        );
      })}
      {quiz.length < QUIZ.max && (
        <Button
          variant="outlined"
          startIcon={<Icon name="plus" size={20} />}
          onClick={() => onChange([...quiz, { id: ulid(), q: "", answers: [], right: "" }])}
          sx={{ borderWidth: 2, minHeight: 52, fontSize: 17 }}
        >
          {t("quizMaker.add")}
        </Button>
      )}
    </Box>
  );
}
