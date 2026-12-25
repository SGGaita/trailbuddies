"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Dialog from "@mui/material/Dialog";
import IconButton from "@mui/material/IconButton";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import { colors } from "@/lib/tokens";
import { t } from "@trailbuddies/i18n";
import {
  CARD_LIMITS,
  LIMITS,
  TEMPLATES,
  HINTS,
  LESSON_GAMES,
  groupsOf,
  moveCard,
  remixUnit,
  templateProblem,
  unnamed,
} from "@trailbuddies/domain";
import { getUnit } from "@trailbuddies/content";

const BANDS = ["seedling", "sprout", "explorer"];
import { ulid } from "@trailbuddies/sync";
import { useFamily, useHydrated } from "@/lib/store";
import { api, canEdit, refreshAccount } from "@/lib/account";
import ReportShare from "@/components/share/ReportShare";
import FamilyShell from "@/components/shell/FamilyShell";
import Buddy from "@/components/art/Buddy";
import Icon from "@/components/Icon";
import Loading from "@/components/Loading";
import CardPanel, { tidyCard } from "./CardPanel";
import DropPhotos from "./DropPhotos";
import QuizMaker from "./QuizMaker";
import WordList from "./WordList";
import { useMediaConsent } from "./useMediaConsent";
import { CardPic, ChoiceChip, Field, Pill, UploadBanner, inputSx } from "./parts";

/** P10 shortcuts to the other creation tools. */
const TILES = [
  { icon: "sparkle", key: "builder.tile.remix", href: "/family/create/remix" },
  { icon: "share", key: "builder.tile.import", href: "/family/create/import" },
  { icon: "trail", key: "builder.tile.trail" },
  { icon: "badge", key: "builder.tile.badge", href: "/family/create/badge" },
];
const label = { fontWeight: 800, fontSize: 15 };

const blank = () => ({
  id: null,
  title: "",
  template: "learn",
  cards: [],
  assigned: [],
  question: "",
  puzzleCard: undefined,
});

/** P10–P12 Lesson Builder: cards, then how it's played and who gets it. ?id= edits a lesson. */
export default function LessonEditor() {
  const ready = useHydrated();
  const params = useSearchParams();
  if (!ready) return <Loading />;
  const id = params.get("id");
  const remix = id ? null : params.get("remix");
  return <Editor key={id || (remix && `remix-${remix}`) || "new"} id={id} remix={remix} />;
}

function Editor({ id, remix }) {
  const s = useFamily();
  const router = useRouter();
  const existing = id ? s.lessons.find((l) => l.id === id) : null;
  // BLD-12: ?remix=<unit> starts from a copy of a built-in unit; saving makes a new lesson.
  const [remixed] = useState(() => {
    const unit = remix ? getUnit(remix) : null;
    return unit ? { unit, ...remixUnit(unit, ulid) } : null;
  });
  const [draft, setDraft] = useState(() =>
    existing
      ? { ...blank(), ...structuredClone(existing), question: existing.question || "" }
      : remixed
        ? { ...blank(), ...remixed.draft }
        : blank(),
  );
  const [step, setStep] = useState(/** @type {"cards" | "play"} */ ("cards"));
  const [editing, setEditing] = useState(/** @type {null | { index: number, card: any }} */ (null));
  const [published, setPublished] = useState(/** @type {any} */ (null));
  const [deleting, setDeleting] = useState(false);
  const [typing, setTyping] = useState(false);
  const [error, setError] = useState("");
  // BLD-14: on a laptop the card being edited sits beside the list.
  const laptop = useMediaQuery((theme) => theme.breakpoints.up("lg"), { noSsr: true });
  const live = useRef(/** @type {any} */ (null));
  const keepLive = useCallback((card) => {
    live.current = card;
  }, []);
  // A picture dropped where it can't be used mustn't make the browser open it and lose the lesson.
  useEffect(() => {
    const stop = (e) => {
      if ([...(e.dataTransfer?.types || [])].includes("Files")) e.preventDefault();
    };
    window.addEventListener("dragover", stop);
    window.addEventListener("drop", stop);
    return () => {
      window.removeEventListener("dragover", stop);
      window.removeEventListener("drop", stop);
    };
  }, []);
  const { ensureConsent, dialog: consentDialog } = useMediaConsent(setError);
  const editable = canEdit(s);
  const kids = s.learners;
  const nameOf = (lid) => kids.find((l) => l.id === lid)?.name;
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  // BLD-06: lesson settings; undefined means "the default".
  const setOption = (key, v) =>
    setDraft((d) => {
      const options = { ...(d.options || {}) };
      if (v === undefined) delete options[key];
      else options[key] = v;
      return { ...d, options };
    });
  const groups = groupsOf(draft.cards);

  if (id && !existing && !published)
    return (
      <FamilyShell title={t("builder.title")} back="/family/create" family={s.family} active="/family/create">
        <Alert severity="info">{t("builder.none")}</Alert>
      </FamilyShell>
    );

  /** Photos and recordings need the family's optional consent (account families only). */
  const saveCard = (card) => {
    putCard(card);
    setEditing(null);
  };
  const putCard = (card) =>
    setDraft((d) => ({
      ...d,
      cards: d.cards.some((c) => c.id === card.id)
        ? d.cards.map((c) => (c.id === card.id ? card : c))
        : d.cards.length < CARD_LIMITS.max
          ? [...d.cards, card]
          : d.cards,
    }));
  /** Beside the list, going to another card (or on to the games) keeps what was typed. */
  const keepEdits = () => {
    if (!editing || !live.current || live.current.id !== editing.card.id) return;
    const card = tidyCard(live.current);
    if (card.label) putCard(card);
  };
  const openCard = (next) => {
    keepEdits();
    live.current = null;
    setEditing(next);
  };
  const save = (assigned = draft.assigned) => {
    const saved = useFamily.getState().saveLesson({
      ...draft,
      id: draft.id || ulid(),
      assigned,
      question: draft.question || undefined,
    });
    set({ id: saved.id, version: saved.version });
    return saved;
  };
  const publish = () => {
    const saved = save();
    setPublished(saved);
  };
  const preview = () => {
    const saved = save();
    const who = saved.assigned[0] || kids.find((k) => k.buddy)?.id || kids[0]?.id;
    router.push(`/family/create/preview?id=${saved.id}&learner=${who}`);
  };

  /** Each step starts at the top, however long the card list was. */
  const goTo = (to) => {
    keepEdits();
    setEditing(null);
    setStep(to);
    window.scrollTo(0, 0);
  };

  const needed = CARD_LIMITS.min - draft.cards.length;
  const nameless = unnamed(draft.cards);
  const problem = templateProblem(draft.cards, draft.template, draft.options?.quiz);
  const photoCards = draft.cards.filter((c) => c.photo);
  const title = existing ? existing.title : t("builder.title");
  const playTitle = draft.title.trim() || t("builder.untitled");
  const others = [...s.lessons].reverse().filter((l) => l.id !== draft.id && !l.deleted);

  if (!editable)
    return (
      <FamilyShell title={title} back="/family/create" family={s.family} active="/family/create">
        <Alert severity="info">{t("builder.viewOnly")}</Alert>
      </FamilyShell>
    );

  const panel = editing && (
    <CardPanel
      key={editing.card.id}
      title={editing.index >= 0 ? t("builder.editCard") : t("builder.addCard")}
      beside={laptop}
      onChange={keepLive}
      family={s.family}
      card={editing.card}
      groups={groups}
      ensureConsent={ensureConsent}
      onSave={saveCard}
      onCancel={() => setEditing(null)}
    >
      {!laptop && consentDialog}
    </CardPanel>
  );
  if (editing && !laptop) return panel;

  const names = draft.assigned.map(nameOf).filter(Boolean);
  const cardsStep = step === "cards";
  return (
    <FamilyShell
      title={cardsStep ? title : playTitle}
      {...(cardsStep ? { back: "/family/create" } : { onBack: () => goTo("cards") })}
      family={s.family}
      active="/family/create"
      wide={cardsStep && laptop}
      foot={
        cardsStep ? (
          <Button key="next" variant="contained" disabled={needed > 0 || nameless > 0} onClick={() => goTo("play")}>
            {t("builder.toPlay")}
          </Button>
        ) : (
          <Button
            key="publish"
            variant="contained"
            color="secondary"
            disabled={!!problem || !draft.assigned.length}
            onClick={publish}
          >
            {names.length ? t("builder.publish", { names: names.join(" & ") }) : t("builder.publishNone")}
          </Button>
        )
      }
      footNote={
        cardsStep && needed > 0
          ? needed === 1
            ? t("builder.needOne")
            : t("builder.needMore", { n: needed })
          : cardsStep && nameless > 0
            ? t(nameless === 1 ? "drop.needsNameOne" : "drop.needsNames", { n: nameless })
            : null
      }
    >
      <UploadBanner />
      {remixed && !draft.id && cardsStep && (
        <Alert severity="info" data-testid="remix-note" sx={{ borderRadius: 4 }}>
          {t("builder.remixNote", { unit: remixed.unit.title })}
          {remixed.left > 0 && ` ${t("builder.remixLeft", { n: remixed.left })}`}
        </Alert>
      )}
      {error && <Alert severity="warning">{error}</Alert>}
      {consentDialog}
      {cardsStep ? (
        <Box sx={laptop ? { display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 3, alignItems: "start" } : { display: "contents" }}>
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1.75, minWidth: 0 }}>
          <Field label={t("builder.name")} id="lesson-name">
            <TextField
              id="lesson-name"
              placeholder={t("builder.namePh")}
              value={draft.title}
              onChange={(e) => set({ title: e.target.value })}
              slotProps={{ htmlInput: { maxLength: LIMITS.title } }}
              sx={inputSx}
            />
          </Field>
          <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 1.25 }}>
            <Typography component="h2" sx={label}>
              {t("builder.cards", { n: draft.cards.length })}
            </Typography>
            <Typography sx={{ color: "text.secondary", fontSize: 13 }}>{t("builder.cardsRange")}</Typography>
          </Box>
          {draft.cards.length > 0 && (
            <Box
              component="ul"
              aria-label={t("builder.cards", { n: draft.cards.length })}
              sx={{ listStyle: "none", m: 0, p: 0, display: "flex", flexDirection: "column", gap: 1.25 }}
            >
              {draft.cards.map((c, i) => (
                <li key={c.id}>
                  <Card
                    sx={{
                      p: 1.75,
                      display: "flex",
                      alignItems: "center",
                      gap: 1.5,
                      ...(editing?.card.id === c.id ? { borderColor: colors.primary.deep, bgcolor: colors.primary.soft } : {}),
                    }}
                  >
                    <CardPic card={c} size={56} />
                    <Box
                      component="button"
                      type="button"
                      aria-current={editing?.card.id === c.id || undefined}
                      onClick={() => openCard({ index: i, card: c })}
                      sx={{
                        flex: 1,
                        minWidth: 0,
                        textAlign: "left",
                        border: 0,
                        bgcolor: "transparent",
                        p: 0,
                        cursor: "pointer",
                        color: "text.primary",
                        font: "inherit",
                      }}
                    >
                      <Typography sx={{ fontWeight: 800, ...(c.label ? {} : { color: colors.bad.main }) }} noWrap>
                        {c.label || t("drop.nameIt")}
                      </Typography>
                      <Typography sx={{ color: "text.secondary", fontSize: 13 }} noWrap>
                        {c.voice ? t("builder.yourVoice") : t("builder.deviceVoice")}
                        {c.group ? ` · ${c.group}` : ""}
                        {c.fact ? ` · ${c.fact}` : ""}
                      </Typography>
                    </Box>
                    {draft.cards.length > 1 &&
                      [-1, 1].map((by) => (
                        <IconButton
                          key={by}
                          aria-label={t(by < 0 ? "builder.moveUp" : "builder.moveDown", { label: c.label || t("drop.cardN", { n: i + 1 }) })}
                          disabled={by < 0 ? i === 0 : i === draft.cards.length - 1}
                          onClick={() => set({ cards: moveCard(draft.cards, i, by) })}
                          sx={{ width: 40, height: 40, mx: -0.5, color: "text.primary", "&.Mui-disabled": { opacity: 0.25 } }}
                        >
                          <Box component="span" sx={{ display: "flex", transform: `rotate(${by < 0 ? 90 : -90}deg)` }}>
                            <Icon name="back" size={18} />
                          </Box>
                        </IconButton>
                      ))}
                    <IconButton
                      aria-label={t("builder.removeCard", { label: c.label || t("drop.cardN", { n: i + 1 }) })}
                      onClick={() => {
                        if (editing?.card.id === c.id) setEditing(null);
                        set({ cards: draft.cards.filter((x) => x.id !== c.id) });
                      }}
                      sx={{
                        width: 40,
                        height: 40,
                        border: `1.5px solid ${colors.line}`,
                        color: "text.primary",
                      }}
                    >
                      <Icon name="x" size={18} />
                    </IconButton>
                  </Card>
                </li>
              ))}
            </Box>
          )}
          {draft.cards.length < CARD_LIMITS.max && (
            <Button
              variant="outlined"
              onClick={() => openCard({ index: -1, card: { id: ulid() } })}
              startIcon={<Icon name="plus" size={20} />}
              sx={{ borderWidth: 2, minHeight: 52, fontSize: 17 }}
            >
              {t("builder.addCard")}
            </Button>
          )}
          {draft.cards.length < CARD_LIMITS.max && (
            <Button variant="outlined" onClick={() => setTyping(true)} startIcon={<Icon name="book" size={20} />} sx={{ borderWidth: 2, minHeight: 52, fontSize: 17 }}>
              {t("wordList.open")}
            </Button>
          )}
          <DropPhotos
            count={draft.cards.length}
            ensureConsent={ensureConsent}
            onCard={putCard}
            onDone={(cards) => {
              // Straight to the first photo whose file name said nothing, ready to be named.
              const first = cards.find((c) => !c.label);
              if (laptop && first) setEditing((now) => now || { index: 0, card: first });
            }}
          />
          {typing && (
            <WordList
              have={draft.cards}
              onClose={() => setTyping(false)}
              onAdd={(cards) => {
                // A lesson that starts from typed words is most likely this week's spellings.
                set({ cards: [...draft.cards, ...cards], ...(draft.cards.length ? {} : { template: "spell" }) });
                setTyping(false);
              }}
            />
          )}
        </Box>
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            gap: 1.75,
            minWidth: 0,
            // The card being edited stays on screen however far down the list it is.
            ...(panel ? { position: "sticky", top: 92, maxHeight: "calc(100dvh - 220px)", overflowY: "auto", borderRadius: 4.5 } : {}),
          }}
        >
          {panel}
          <Box sx={{ display: panel ? "none" : "grid", gridTemplateColumns: "1fr 1fr", gap: 1.25 }}>
            {TILES.map((tile) => (
              <Card
                key={tile.key}
                {...(tile.href ? { component: Link, href: tile.href } : { "aria-disabled": true })}
                sx={{ p: 1.75, display: "flex", flexDirection: "column", gap: 0.75, minHeight: 70, textDecoration: "none" }}
              >
                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <Icon name={tile.icon} size={20} />
                  {!tile.href && <Pill tone="soon">{t("builder.soon")}</Pill>}
                </Box>
                <Typography sx={{ fontWeight: 800, textAlign: "center" }}>{t(tile.key)}</Typography>
              </Card>
            ))}
          </Box>
          {!panel && others.length > 0 && (
            <>
              <Typography component="h2" sx={label}>
                {t("builder.mine")}
              </Typography>
              <Card component="ul" sx={{ listStyle: "none", m: 0, px: 1.75, py: 0.25, gap: 0 }}>
                {others.map((l, i) => {
                  const who = l.assigned.map(nameOf).filter(Boolean);
                  return (
                    <li key={l.id}>
                      <Box
                        component={Link}
                        href={`/family/create/lesson?id=${l.id}`}
                        sx={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 1.25,
                          py: 1.25,
                          borderTop: i ? `1px solid ${colors.line}` : 0,
                          textDecoration: "none",
                          color: "text.primary",
                        }}
                      >
                        <Box sx={{ minWidth: 0 }}>
                          <Typography sx={{ fontWeight: 800 }} noWrap>
                            {l.title}
                          </Typography>
                          <Typography sx={{ color: "text.secondary", fontSize: 13 }} noWrap>
                            {t("builder.cardsN", { n: l.cards.length })} ·{" "}
                            {who.length
                              ? t("builder.forWho", { names: who.join(", ") })
                              : t("builder.forNobody")}
                          </Typography>
                        </Box>
                        <Box sx={{ transform: "scaleX(-1)", display: "flex", flex: "none" }}>
                          <Icon name="back" size={20} />
                        </Box>
                      </Box>
                    </li>
                  );
                })}
              </Card>
            </>
          )}
          {existing?.sourceShare && <ReportShare shareId={existing.sourceShare} what="lesson" />}
          {existing && (
            <Button color="error" onClick={() => setDeleting(true)} sx={{ alignSelf: "flex-start" }}>
              {t("builder.delete")}
            </Button>
          )}
        </Box>
        </Box>
      ) : (
        <>
          <Typography component="h2" sx={label}>
            {t("builder.how")}
          </Typography>
          <Card role="radiogroup" aria-label={t("builder.how")} sx={{ px: 1.75, py: 0.25, gap: 0 }}>
            {TEMPLATES.map((tp, i) => {
              const p = templateProblem(draft.cards, tp, draft.options?.quiz);
              const on = draft.template === tp;
              return (
                <Box
                  key={tp}
                  component="button"
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => set({ template: tp })}
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 1.25,
                    width: "100%",
                    py: 1.25,
                    px: 0,
                    border: 0,
                    borderTop: i ? `1px solid ${colors.line}` : 0,
                    bgcolor: "transparent",
                    textAlign: "left",
                    color: "text.primary",
                    font: "inherit",
                    cursor: "pointer",
                  }}
                >
                  <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 800 }}>{t(`builder.tpl.${tp}`)}</Typography>
                    <Typography sx={{ color: "text.secondary", fontSize: 13 }}>
                      {t(`builder.tpl.${tp}Sub`)}
                    </Typography>
                    {p && (
                      <Typography sx={{ color: colors.coral.deep, fontWeight: 800, fontSize: 13 }}>
                        {t(`builder.need.${p.need}`, { n: p.n })}
                      </Typography>
                    )}
                  </Box>
                  {on && <Pill>{t("builder.chosen")}</Pill>}
                </Box>
              );
            })}
          </Card>
          {draft.template === "quiz" && (
            <QuizMaker cards={draft.cards} quiz={draft.options?.quiz || []} onChange={(quiz) => setOption("quiz", quiz.length ? quiz : undefined)} />
          )}
          {draft.template === "puzzle" && photoCards.length > 0 && (
            <Card sx={{ p: 1.75, display: "flex", flexDirection: "column", gap: 1.5 }}>
              <Field label={t("builder.question")} id="puzzle-question">
                <TextField
                  id="puzzle-question"
                  placeholder={t("builder.questionPh")}
                  value={draft.question}
                  onChange={(e) => set({ question: e.target.value })}
                  slotProps={{ htmlInput: { maxLength: LIMITS.question } }}
                  sx={inputSx}
                />
              </Field>
              <Typography sx={{ fontWeight: 800 }}>{t("builder.puzzleCard")}</Typography>
              <Box
                role="radiogroup"
                aria-label={t("builder.puzzleCard")}
                sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}
              >
                {photoCards.map((c) => {
                  const on = (draft.puzzleCard || photoCards[0].id) === c.id;
                  return (
                    <Box
                      key={c.id}
                      component="button"
                      type="button"
                      role="radio"
                      aria-checked={on}
                      aria-label={c.label}
                      onClick={() => set({ puzzleCard: c.id })}
                      sx={{
                        p: 0.5,
                        borderRadius: 4,
                        border: `3px solid ${on ? colors.leaf.main : "transparent"}`,
                        bgcolor: "transparent",
                        cursor: "pointer",
                      }}
                    >
                      <CardPic card={c} size={64} />
                    </Box>
                  );
                })}
              </Box>
            </Card>
          )}
          <Card sx={{ p: 1.75, display: "flex", flexDirection: "column", gap: 1.5 }} aria-label={t("builder.settings")} component="section">
            <Typography sx={{ fontWeight: 800 }}>{t("builder.settings")}</Typography>
            <Typography sx={{ fontSize: 14, color: "text.secondary", mt: -1 }}>{t("builder.settingsSub")}</Typography>
            {[
              {
                key: "band",
                title: t("builder.band"),
                items: [["", t("builder.eachChild")], ...BANDS.map((b) => [b, t(`band.${b}`)])],
              },
              {
                key: "activities",
                title: t("builder.activities"),
                items: [["", t("builder.default")], ...[3, 4, 5, 6, 8].map((n) => [n, String(n)])],
              },
              {
                key: "hints",
                title: t("builder.hints"),
                items: HINTS.map((h) => [h === "full" ? "" : h, t(`builder.hints.${h}`)]),
              },
            ]
              // A quiz has one activity for each question.
              .filter((row) => !(row.key === "activities" && draft.template === "quiz"))
              .map((row) => (
              <Box key={row.key} sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
                <Typography sx={{ fontWeight: 700, fontSize: 14 }}>{row.title}</Typography>
                <Box role="group" aria-label={row.title} sx={{ display: "flex", gap: 0.75, flexWrap: "wrap" }}>
                  {row.items.map(([v, text]) => {
                    const on = (draft.options?.[row.key] ?? "") === v;
                    return (
                      <ChoiceChip
                        key={String(v)}
                        on={on}
                        onClick={() => setOption(row.key, v === "" ? undefined : v)}
                      >
                        {text}
                      </ChoiceChip>
                    );
                  })}
                </Box>
              </Box>
            ))}
            <Box sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
              <Typography sx={{ fontWeight: 700, fontSize: 14 }}>{t("builder.games")}</Typography>
              <Box role="group" aria-label={t("builder.games")} sx={{ display: "flex", gap: 0.75, flexWrap: "wrap" }}>
                {LESSON_GAMES.map((g) => {
                  const games = draft.options?.games ?? LESSON_GAMES;
                  const on = games.includes(g);
                  return (
                    <ChoiceChip
                      key={g}
                      on={on}
                      onClick={() => setOption("games", on ? games.filter((x) => x !== g) : [...games, g])}
                    >
                      {t(`games.${g}`)}
                    </ChoiceChip>
                  );
                })}
              </Box>
            </Box>
          </Card>
          <Typography component="h2" sx={label}>
            {t("builder.who")}
          </Typography>
          <Box role="group" aria-label={t("builder.who")} sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
            {kids.map((k) => {
              const on = draft.assigned.includes(k.id);
              return (
                <ChoiceChip
                  key={k.id}
                  on={on}
                  onClick={() =>
                    set({
                      assigned: on ? draft.assigned.filter((x) => x !== k.id) : [...draft.assigned, k.id],
                    })
                  }
                >
                  {k.name}
                </ChoiceChip>
              );
            })}
          </Box>
          <Card sx={{ p: 1.75, display: "flex", flexDirection: "row", alignItems: "center", gap: 1.25 }}>
            <Icon name="share" size={20} />
            <Typography sx={{ color: "text.secondary", fontSize: 13, flex: 1 }}>
              {t("builder.shareSoon")}
            </Typography>
          </Card>
          <Button
            variant="outlined"
            disabled={!!problem}
            onClick={preview}
            startIcon={<Icon name="play" size={20} />}
            sx={{ borderWidth: 2, minHeight: 52, fontSize: 17 }}
          >
            {t("builder.preview")}
          </Button>
        </>
      )}

      <Dialog
        open={!!published}
        slotProps={{
          paper: {
            sx: {
              borderRadius: 5.5,
              p: 3,
              maxWidth: 440,
              textAlign: "center",
              alignItems: "center",
              gap: 1.5,
            },
          },
        }}
      >
        <Buddy fallback="zip" mood="cheer" size={90} />
        <Typography variant="h5" component="h2">
          {t("builder.live", { title: published?.title || "" })}
        </Typography>
        <Typography sx={{ color: "text.secondary" }}>
          {t("builder.liveSub", {
            names: (published?.assigned || []).map(nameOf).filter(Boolean).join(" and "),
          })}
        </Typography>
        <Button component={Link} href="/family/create" variant="contained" autoFocus>
          {t("builder.done")}
        </Button>
      </Dialog>

      <Dialog
        open={deleting}
        onClose={() => setDeleting(false)}
        slotProps={{ paper: { sx: { borderRadius: 5.5, p: 3, maxWidth: 420, gap: 1.5 } } }}
      >
        <Typography>{t("builder.deleteSure", { title: existing?.title || "" })}</Typography>
        <Box sx={{ display: "flex", gap: 1.25, justifyContent: "flex-end" }}>
          <Button onClick={() => setDeleting(false)}>{t("builder.cancel")}</Button>
          <Button
            color="error"
            variant="contained"
            onClick={() => {
              useFamily.getState().deleteLesson(existing.id);
              router.push("/family/create");
            }}
          >
            {t("builder.delete")}
          </Button>
        </Box>
      </Dialog>
    </FamilyShell>
  );
}
