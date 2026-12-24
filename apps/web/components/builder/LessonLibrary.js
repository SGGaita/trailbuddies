"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import Dialog from "@mui/material/Dialog";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { alpha, colors, roles } from "@/lib/tokens";
import { t } from "@trailbuddies/i18n";
import {
  LIBRARY_LIMITS,
  addCategory,
  categoryProblem,
  deleteCategory,
  librarySections,
  moveCategory,
  nudgeLesson,
  placeLesson,
  renameCategory,
} from "@trailbuddies/domain";
import { ulid } from "@trailbuddies/sync";
import { useFamily } from "@/lib/store";
import { canEdit } from "@/lib/account";
import Icon from "@/components/Icon";
import SectionLabel from "@/components/SectionLabel";
import { CardPic, Field, inputSx } from "./parts";

/** How far a press must move before it's a drag, and how near an edge the page scrolls (px). */
const DRAG = 8;
const EDGE = 90;

/**
 * BLD-13 Organise my library: the family's lessons in categories. Drag a lesson by its handle
 * into a category or onto another lesson's place, or use its menu (phones, keyboards, screen
 * readers). The grouping and order save with the family's settings and sync.
 */
export default function LessonLibrary() {
  const lessons = useFamily((s) => s.lessons);
  const learners = useFamily((s) => s.learners);
  const library = useFamily((s) => s.settings.library);
  const setSettings = useFamily((s) => s.setSettings);
  const editable = useFamily(canEdit);
  const [menu, setMenu] = useState(/** @type {null | { el: HTMLElement, lesson?: any, category?: any }} */ (null));
  const [naming, setNaming] = useState(/** @type {null | { id?: string, name: string, lesson?: string }} */ (null));
  const [deleting, setDeleting] = useState(/** @type {any} */ (null));
  const [drag, setDrag] = useState(/** @type {null | { id: string, x: number, y: number, over: string | null }} */ (null));
  const [said, setSaid] = useState("");
  const press = useRef(/** @type {any} */ (null));

  const sections = librarySections(lessons, library);
  const categories = sections.filter((s) => s.id !== null);
  const save = (next, message = "") => {
    setSettings({ library: next });
    setSaid(message);
  };
  const nameOf = (id) => learners.find((l) => l.id === id)?.name;
  const titleOf = (id) => lessons.find((l) => l.id === id)?.title || "";
  const sectionName = (s) => s?.name || t("library.none");
  const put = (lessonId, categoryId, onto) =>
    save(
      placeLesson(lessons, library, lessonId, categoryId, onto),
      t("library.moved", { title: titleOf(lessonId), name: sectionName(sections.find((s) => s.id === categoryId)) }),
    );

  /** What's under the pointer: a category, and the lesson in it when there is one. */
  const targetAt = (x, y) => {
    const el = document.elementFromPoint(x, y);
    const box = el?.closest("[data-category]");
    return box ? { category: box.getAttribute("data-category") || null, lesson: el.closest("[data-lesson]")?.getAttribute("data-lesson") || undefined } : null;
  };
  const down = (id) => (e) => {
    if (e.button > 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    press.current = { id, x: e.clientX, y: e.clientY, moved: false };
  };
  const move = (e) => {
    const p = press.current;
    if (!p) return;
    if (!p.moved && Math.hypot(e.clientX - p.x, e.clientY - p.y) < DRAG) return;
    p.moved = true;
    // Near the top or bottom edge the page scrolls, to reach categories off the screen.
    if (e.clientY < EDGE) window.scrollBy(0, -14);
    else if (e.clientY > window.innerHeight - EDGE) window.scrollBy(0, 14);
    const at = targetAt(e.clientX, e.clientY);
    setDrag({ id: p.id, x: e.clientX, y: e.clientY, over: at ? at.lesson || `in-${at.category || ""}` : null });
  };
  const up = (e) => {
    const p = press.current;
    press.current = null;
    setDrag(null);
    if (!p?.moved || e.type === "pointercancel") return;
    const at = targetAt(e.clientX, e.clientY);
    if (at && at.lesson !== p.id) put(p.id, at.category, at.lesson);
  };

  const close = () => setMenu(null);
  const pick = (fn) => () => {
    close();
    fn();
  };
  const menuLesson = menu?.lesson;
  const home = menuLesson && sections.find((s) => s.lessons.some((l) => l.id === menuLesson.id));
  const spot = home ? home.lessons.findIndex((l) => l.id === menuLesson.id) : -1;
  const menuCategory = menu?.category;
  const catSpot = menuCategory ? categories.findIndex((c) => c.id === menuCategory.id) : -1;
  const problem = naming && categoryProblem(library, naming.name, naming.id);

  const saveName = () => {
    if (problem) return;
    const name = naming.name;
    if (naming.id) save(renameCategory(lessons, library, naming.id, name));
    else {
      const id = ulid();
      let next = addCategory(lessons, library, { id, name });
      if (naming.lesson) next = placeLesson(lessons, next, naming.lesson, id);
      save(next, naming.lesson ? t("library.moved", { title: titleOf(naming.lesson), name: name.trim() }) : "");
    }
    setNaming(null);
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, flexWrap: "wrap" }}>
        <SectionLabel>{t("builder.mine")}</SectionLabel>
        {editable && lessons.length > 0 && categories.length < LIBRARY_LIMITS.categories && (
          <Button variant="outlined" startIcon={<Icon name="plus" size={18} />} onClick={() => setNaming({ name: "" })}>
            {t("library.new")}
          </Button>
        )}
      </Box>
      <Box role="status" sx={{ position: "absolute", width: "1px", height: "1px", overflow: "hidden", clipPath: "inset(50%)" }}>
        {said}
      </Box>
      {lessons.length === 0 && categories.length === 0 ? (
        <Card sx={{ p: 2, bgcolor: colors.sun.soft, borderColor: colors.sun.main }}>
          <Typography>{t("builder.none")}</Typography>
        </Card>
      ) : (
        sections.map((s) => {
          const over = drag?.over === `in-${s.id || ""}`;
          // With no categories the list looks as it always did.
          const boxed = categories.length > 0;
          if (s.id === null && boxed && !s.lessons.length && !drag) return null;
          return (
            <Box
              key={s.id || "none"}
              component="section"
              aria-label={sectionName(s)}
              data-category={s.id || ""}
              data-name={sectionName(s)}
              sx={
                boxed
                  ? {
                      p: { xs: 1.25, sm: 1.75 },
                      borderRadius: 5.5,
                      border: `2px ${s.id ? "solid" : "dashed"} ${over ? colors.sky.deep : colors.line}`,
                      bgcolor: over ? colors.sky.soft : s.id ? alpha(roles.surface, 0.5) : "transparent",
                    }
                  : undefined
              }
            >
              {boxed && (
                <Box sx={{ display: "flex", alignItems: "center", gap: 1, minHeight: 48, mb: 0.5 }}>
                  <Typography component="h3" sx={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 20, minWidth: 0 }} noWrap>
                    {sectionName(s)}
                  </Typography>
                  <Typography sx={{ color: "text.secondary", fontSize: 14, flex: 1, whiteSpace: "nowrap" }}>
                    {s.lessons.length === 1 ? t("library.countOne") : t("library.count", { n: s.lessons.length })}
                  </Typography>
                  {editable && s.id && (
                    <IconButton
                      aria-label={t("library.categoryMenu", { name: s.name })}
                      aria-haspopup="menu"
                      onClick={(e) => setMenu({ el: e.currentTarget, category: s })}
                      sx={{ width: 48, height: 48, color: "text.primary", fontWeight: 800, fontSize: 22 }}
                    >
                      <span aria-hidden="true">⋯</span>
                    </IconButton>
                  )}
                </Box>
              )}
              {s.lessons.length === 0 ? (
                <Typography sx={{ color: "text.secondary", fontSize: 14, px: 0.5, pb: 1 }}>{t(editable ? "library.empty" : "library.emptyView")}</Typography>
              ) : (
                <Box component="ul" aria-label={boxed ? sectionName(s) : t("builder.mine")} sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gap: 1.5, gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" } }}>
                  {s.lessons.map((l) => {
                    const names = l.assigned.map(nameOf).filter(Boolean);
                    return (
                      <li key={l.id} data-lesson={l.id} data-title={l.title}>
                        <Card
                          sx={{
                            p: 1,
                            display: "flex",
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 0.5,
                            opacity: drag?.id === l.id ? 0.4 : 1,
                            ...(drag && drag.over === l.id && drag.id !== l.id ? { borderColor: colors.sky.deep, bgcolor: colors.sky.soft } : {}),
                          }}
                        >
                          {editable && (
                            <Box
                              aria-hidden="true"
                              data-drag={l.title}
                              title={t("library.drag")}
                              onPointerDown={down(l.id)}
                              onPointerMove={move}
                              onPointerUp={up}
                              onPointerCancel={up}
                              sx={{ width: 32, alignSelf: "stretch", minHeight: 48, flex: "none", display: "grid", placeItems: "center", cursor: drag ? "grabbing" : "grab", touchAction: "none", userSelect: "none", color: "text.secondary", fontSize: 20, lineHeight: 1 }}
                            >
                              ⠿
                            </Box>
                          )}
                          <Box
                            component={Link}
                            href={`/family/create/lesson?id=${l.id}`}
                            draggable={false}
                            sx={{ flex: 1, minWidth: 0, p: 0.5, display: "flex", alignItems: "center", gap: 1.5, textDecoration: "none", color: "text.primary" }}
                          >
                            <CardPic card={l.cards[0]} size={64} />
                            <Box sx={{ flex: 1, minWidth: 0 }}>
                              <Typography sx={{ fontWeight: 800, fontSize: 17 }} noWrap>
                                {l.title}
                              </Typography>
                              <Typography sx={{ color: "text.secondary", fontSize: 14 }}>
                                {t("builder.cardsN", { n: l.cards.length })} · {t(`builder.tpl.${l.template}`)}
                              </Typography>
                              <Typography sx={{ color: "text.secondary", fontSize: 14 }} noWrap>
                                {names.length ? t("builder.forWho", { names: names.join(", ") }) : t("builder.forNobody")}
                              </Typography>
                            </Box>
                          </Box>
                          {editable && (
                            <IconButton
                              aria-label={t("library.lessonMenu", { title: l.title })}
                              aria-haspopup="menu"
                              onClick={(e) => setMenu({ el: e.currentTarget, lesson: l })}
                              sx={{ width: 48, height: 48, flex: "none", color: "text.primary", fontWeight: 800, fontSize: 22 }}
                            >
                              <span aria-hidden="true">⋯</span>
                            </IconButton>
                          )}
                        </Card>
                      </li>
                    );
                  })}
                </Box>
              )}
            </Box>
          );
        })
      )}

      <Menu anchorEl={menu?.el} open={!!menu} onClose={close} slotProps={{ paper: { sx: { borderRadius: 4.5, minWidth: 220, maxWidth: 320, maxHeight: "60vh" } } }}>
        {menuLesson && [
          <Typography key="to" component="li" role="presentation" sx={{ px: 2, py: 0.75, fontSize: 13, fontWeight: 800, color: "text.secondary" }}>
            {t("library.moveTo")}
          </Typography>,
          ...sections
            .filter((s) => s !== home)
            .map((s) => (
              <MenuItem key={s.id || "none"} onClick={pick(() => put(menuLesson.id, s.id))} sx={{ minHeight: 48, whiteSpace: "normal" }}>
                {sectionName(s)}
              </MenuItem>
            )),
          categories.length < LIBRARY_LIMITS.categories && (
            <MenuItem key="new" onClick={pick(() => setNaming({ name: "", lesson: menuLesson.id }))} sx={{ minHeight: 48 }}>
              {t("library.newMenu")}
            </MenuItem>
          ),
          <Divider key="line" />,
          <MenuItem key="up" disabled={spot <= 0} onClick={pick(() => save(nudgeLesson(lessons, library, menuLesson.id, -1)))} sx={{ minHeight: 48 }}>
            {t("library.up")}
          </MenuItem>,
          <MenuItem key="down" disabled={!home || spot >= home.lessons.length - 1} onClick={pick(() => save(nudgeLesson(lessons, library, menuLesson.id, 1)))} sx={{ minHeight: 48 }}>
            {t("library.down")}
          </MenuItem>,
        ]}
        {menuCategory && [
          <MenuItem key="rename" onClick={pick(() => setNaming({ id: menuCategory.id, name: menuCategory.name }))} sx={{ minHeight: 48 }}>
            {t("library.rename")}
          </MenuItem>,
          <MenuItem key="up" disabled={catSpot <= 0} onClick={pick(() => save(moveCategory(lessons, library, menuCategory.id, -1)))} sx={{ minHeight: 48 }}>
            {t("library.up")}
          </MenuItem>,
          <MenuItem key="down" disabled={catSpot >= categories.length - 1} onClick={pick(() => save(moveCategory(lessons, library, menuCategory.id, 1)))} sx={{ minHeight: 48 }}>
            {t("library.down")}
          </MenuItem>,
          <MenuItem key="delete" onClick={pick(() => setDeleting(menuCategory))} sx={{ minHeight: 48, color: colors.bad.main }}>
            {t("library.delete")}
          </MenuItem>,
        ]}
      </Menu>

      <Dialog open={!!naming} onClose={() => setNaming(null)} fullWidth slotProps={{ paper: { sx: { borderRadius: 5.5, p: 3, maxWidth: 420 } } }}>
        {naming && (
          <Box
            component="form"
            onSubmit={(e) => {
              e.preventDefault();
              saveName();
            }}
            sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}
          >
            <Typography variant="h5" component="h2">
              {t(naming.id ? "library.rename" : "library.new")}
            </Typography>
            <Field label={t("library.name")} id="category-name">
              <TextField
                id="category-name"
                autoFocus
                placeholder={t("library.namePh")}
                value={naming.name}
                error={problem === "taken"}
                helperText={problem === "taken" ? t("library.taken") : " "}
                onChange={(e) => setNaming({ ...naming, name: e.target.value })}
                slotProps={{ htmlInput: { maxLength: LIBRARY_LIMITS.name } }}
                sx={inputSx}
              />
            </Field>
            <Box sx={{ display: "flex", gap: 1.25, justifyContent: "flex-end" }}>
              <Button onClick={() => setNaming(null)}>{t("builder.cancel")}</Button>
              <Button type="submit" variant="contained" disabled={!!problem}>
                {t("library.save")}
              </Button>
            </Box>
          </Box>
        )}
      </Dialog>

      <Dialog open={!!deleting} onClose={() => setDeleting(null)} slotProps={{ paper: { sx: { borderRadius: 5.5, p: 3, maxWidth: 420, gap: 1.5 } } }}>
        <Typography>{t("library.deleteSure", { name: deleting?.name || "" })}</Typography>
        <Box sx={{ display: "flex", gap: 1.25, justifyContent: "flex-end" }}>
          <Button onClick={() => setDeleting(null)}>{t("builder.cancel")}</Button>
          <Button
            color="error"
            variant="contained"
            onClick={() => {
              save(deleteCategory(lessons, library, deleting.id));
              setDeleting(null);
            }}
          >
            {t("library.delete")}
          </Button>
        </Box>
      </Dialog>

      {drag && (
        <Box
          aria-hidden="true"
          sx={{ position: "fixed", left: drag.x + 12, top: drag.y - 22, zIndex: 2000, pointerEvents: "none", px: 2, py: 1, maxWidth: 240, borderRadius: 4, bgcolor: "background.paper", border: `2px solid ${colors.sky.deep}`, boxShadow: `0 6px 16px ${alpha(roles.shadow, 0.25)}`, fontWeight: 800, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
        >
          {titleOf(drag.id)}
        </Box>
      )}
    </Box>
  );
}
