"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { colors, roles } from "@trailbuddies/tokens";
import { t } from "@trailbuddies/i18n";
import { CHECKPOINTS, TRAIL_RULES, normaliseTrail, trailProblems } from "@trailbuddies/domain";
import { useFamily, useHydrated } from "@/lib/store";
import { canEdit } from "@/lib/account";
import FamilyShell from "@/components/shell/FamilyShell";
import Icon from "@/components/Icon";
import Loading from "@/components/Loading";
import { CardPic, ChoiceChip, Field, inputSx } from "./parts";

/**
 * P13 Custom trail builder (BLD-11): tap the family's lessons in order, pick a checkpoint game
 * and who it's for. Children see it as a path on Family Island that unlocks in order.
 */
export default function TrailBuilder() {
  const ready = useHydrated();
  const q = useSearchParams();
  const s = useFamily();
  const existing = s.trails.find((x) => x.id === q.get("id"));
  if (!ready) return <Loading />;
  return <Form key={existing?.id || "new"} existing={existing} />;
}

function Form({ existing }) {
  const s = useFamily();
  const router = useRouter();
  const [draft, setDraft] = useState(() =>
    existing ? { ...existing } : { title: "", lessons: [], checkpoint: "jigsaw", assigned: s.learners.map((l) => l.id) },
  );
  const [sure, setSure] = useState(false);
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const editable = canEdit(s);
  const trail = normaliseTrail(draft);
  const problems = trailProblems(trail, s.lessons);
  const lessons = s.lessons.filter((l) => l.cards.length);
  const toggle = (id) =>
    set({
      lessons: draft.lessons.includes(id)
        ? draft.lessons.filter((x) => x !== id)
        : draft.lessons.length < TRAIL_RULES.maxLessons
          ? [...draft.lessons, id]
          : draft.lessons,
    });
  const save = () => {
    s.saveTrail({ ...draft, id: existing?.id });
    router.push("/family/create");
  };
  const remove = () => {
    s.deleteTrail(existing.id);
    router.push("/family/create");
  };

  return (
    <FamilyShell
      title={existing ? t("trail.edit") : t("trail.make")}
      back="/family/create"
      family={s.family}
      active="/family/create"
      wide
    >
      <Typography sx={{ color: "text.secondary" }}>{t("trail.intro")}</Typography>
      <Box
        sx={{
          display: "grid",
          gap: 2.5,
          gridTemplateColumns: { xs: "1fr", md: "minmax(0, 3fr) minmax(0, 2fr)" },
          alignItems: "start",
        }}
      >
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <Field label={t("trail.name")} id="trail-name">
            <TextField
              id="trail-name"
              value={draft.title}
              onChange={(e) => set({ title: e.target.value })}
              placeholder={t("trail.namePlaceholder")}
              inputProps={{ maxLength: TRAIL_RULES.maxTitle }}
              disabled={!editable}
              sx={inputSx}
            />
          </Field>
          <Typography component="h2" sx={heading}>
            {t("trail.pick", { max: TRAIL_RULES.maxLessons })}
          </Typography>
          {lessons.length < TRAIL_RULES.minLessons ? (
            <Card sx={{ p: 2, bgcolor: colors.sun.soft, borderColor: colors.sun.main }}>
              <Typography>{t("trail.needMore")}</Typography>
              <Button component={Link} href="/family/create/lesson" sx={{ mt: 1 }} variant="outlined">
                {t("builder.make")}
              </Button>
            </Card>
          ) : (
            <Box component="ul" aria-label={t("trail.pickShort")} sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gap: 1.25 }}>
              {lessons.map((l) => {
                const at = draft.lessons.indexOf(l.id);
                return (
                  <li key={l.id}>
                    <Box
                      component="button"
                      type="button"
                      aria-pressed={at >= 0}
                      data-trail-lesson={l.title}
                      onClick={() => toggle(l.id)}
                      disabled={!editable}
                      sx={{
                        width: "100%",
                        display: "flex",
                        alignItems: "center",
                        gap: 1.5,
                        p: 1.25,
                        borderRadius: 4.5,
                        border: `2px solid ${at >= 0 ? colors.primary.main : colors.line}`,
                        bgcolor: at >= 0 ? colors.primary.soft : "background.paper",
                        color: "text.primary",
                        font: "inherit",
                        textAlign: "left",
                        cursor: "pointer",
                      }}
                    >
                      <Box
                        aria-hidden="true"
                        sx={{
                          width: 36,
                          height: 36,
                          flex: "none",
                          borderRadius: "50%",
                          display: "grid",
                          placeItems: "center",
                          fontWeight: 800,
                          bgcolor: at >= 0 ? colors.primary.deep : colors.line,
                          color: roles.onAccent,
                        }}
                      >
                        {at >= 0 ? at + 1 : ""}
                      </Box>
                      <CardPic card={l.cards[0]} size={52} />
                      <Box sx={{ minWidth: 0 }}>
                        <Typography sx={{ fontWeight: 800 }} noWrap>
                          {l.title}
                        </Typography>
                        <Typography sx={{ fontSize: 14, color: "text.secondary" }}>
                          {t("builder.cardsN", { n: l.cards.length })}
                        </Typography>
                      </Box>
                    </Box>
                  </li>
                );
              })}
            </Box>
          )}
        </Box>

        <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <Typography component="h2" sx={heading}>
            {t("trail.checkpoint")}
          </Typography>
          <Box role="group" aria-label={t("trail.checkpoint")} sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
            {CHECKPOINTS.map((c) => (
              <ChoiceChip key={c} on={draft.checkpoint === c} onClick={() => set({ checkpoint: c })} disabled={!editable}>
                {t(`trail.cp.${c}`)}
              </ChoiceChip>
            ))}
          </Box>
          <Typography sx={{ fontSize: 14, color: "text.secondary" }}>{t(`trail.cpHelp.${trail.checkpoint}`)}</Typography>
          <Typography component="h2" sx={heading}>
            {t("builder.who")}
          </Typography>
          <Box role="group" aria-label={t("builder.who")} sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
            {s.learners.map((k) => {
              const on = draft.assigned.includes(k.id);
              return (
                <ChoiceChip
                  key={k.id}
                  on={on}
                  disabled={!editable}
                  onClick={() => set({ assigned: on ? draft.assigned.filter((x) => x !== k.id) : [...draft.assigned, k.id] })}
                >
                  {k.name}
                </ChoiceChip>
              );
            })}
          </Box>
          <Preview trail={trail} lessons={s.lessons} />
          {editable && (
            <>
              {problems.length > 0 && (
                <Typography role="status" sx={{ color: "text.secondary", fontSize: 14 }}>
                  {t(problems[0])}
                </Typography>
              )}
              <Button variant="contained" size="large" onClick={save} disabled={problems.length > 0}>
                {t("trail.save")}
              </Button>
              {existing &&
                (sure ? (
                  <Box sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap" }}>
                    <Typography sx={{ flex: 1, minWidth: 160 }}>{t("trail.deleteSure")}</Typography>
                    <Button color="error" variant="contained" onClick={remove}>
                      {t("trail.delete")}
                    </Button>
                    <Button onClick={() => setSure(false)}>{t("common.cancel")}</Button>
                  </Box>
                ) : (
                  <Button color="error" onClick={() => setSure(true)} startIcon={<Icon name="x" size={18} />}>
                    {t("trail.delete")}
                  </Button>
                ))}
            </>
          )}
        </Box>
      </Box>
    </FamilyShell>
  );
}

/** What the child will see: numbered stones, the checkpoint and the trophy. */
function Preview({ trail, lessons }) {
  const stops = [
    ...trail.lessons.filter((id) => lessons.some((l) => l.id === id)).map((id, i) => ({ id, label: String(i + 1) })),
    ...(trail.checkpoint === "none" ? [] : [{ id: "cp", label: trail.checkpoint === "memory" ? "🃏" : "🧩" }]),
    { id: "trophy", label: "🏆" },
  ];
  return (
    <Card sx={{ p: 1.75, display: "flex", flexDirection: "column", gap: 1 }} aria-label={t("trail.preview")}>
      <Typography sx={{ fontWeight: 800 }}>{trail.title || t("trail.namePlaceholder")}</Typography>
      <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", rowGap: 1 }}>
        {stops.map((x, i) => (
          <Box key={x.id} sx={{ display: "flex", alignItems: "center" }}>
            {i > 0 && <Box aria-hidden="true" sx={{ width: 18, height: 4, borderRadius: 2, bgcolor: colors.line }} />}
            <Box
              aria-hidden="true"
              sx={{
                width: 40,
                height: 40,
                borderRadius: "50%",
                display: "grid",
                placeItems: "center",
                fontWeight: 800,
                border: `3px solid ${colors.leaf.main}`,
                bgcolor: "background.paper",
              }}
            >
              {x.label}
            </Box>
          </Box>
        ))}
      </Box>
    </Card>
  );
}

const heading = { fontWeight: 800, fontSize: 17 };
