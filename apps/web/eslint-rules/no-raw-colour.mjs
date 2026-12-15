// ACC-08: no raw colours in screens. Every colour comes from @trailbuddies/tokens (colors,
// roles, art, alpha), so the theme and night mode can change them in one place. Art generators
// that draw SVG strings are allow-listed in eslint.config.mjs.
import { art, colors, roles } from "@trailbuddies/tokens";

const COLOUR = /(^|[\s(,:'"=`])(#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|rgba?\(|hsla?\()/i;

/** Where each token value lives, so the message can name it. */
const known = new Map();
const walk = (obj, path) => {
  for (const [k, v] of Object.entries(obj)) {
    const p = Array.isArray(obj) ? `${path}[${k}]` : `${path}.${k}`;
    if (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v)) {
      if (!known.has(v.toLowerCase())) known.set(v.toLowerCase(), p);
    } else if (v && typeof v === "object") walk(v, p);
  }
};
walk(roles, "roles");
walk(colors, "colors");
walk(art, "art");

function hint(value) {
  let v = value.toLowerCase();
  if (/^#[0-9a-f]{3}$/.test(v)) v = "#" + [...v.slice(1)].map((c) => c + c).join("");
  if (v === "#ffffff") return "roles.surface (backgrounds) or roles.onAccent (text on a colour)";
  if (known.has(v)) return known.get(v);
  if (/^#[0-9a-f]{8}$/.test(v)) return `alpha(${known.get(v.slice(0, 7)) || "<token>"}, ${(parseInt(v.slice(7), 16) / 255).toFixed(2)})`;
  if (/^(rgba?|hsla?)\(/.test(v)) return "alpha(roles.shadow, x), alpha(roles.surface, x) or alpha(<token>, x)";
  return "a token (colors, roles or art); add one to packages/tokens if it's new";
}

/** @type {import("eslint").Rule.RuleModule} */
const rule = {
  meta: {
    type: "problem",
    docs: { description: "Colours come from @trailbuddies/tokens, never raw hex/rgb values." },
    messages: { raw: "Raw colour {{value}}: use {{hint}} (from @trailbuddies/tokens) instead." },
    schema: [],
  },
  create(context) {
    const check = (node, text) => {
      const m = typeof text === "string" && text.match(COLOUR);
      if (m) context.report({ node, messageId: "raw", data: { value: m[2].replace(/\($/, "(…)"), hint: hint(m[2].replace(/\($/, "(")) } });
    };
    return {
      Literal: (node) => check(node, node.value),
      TemplateElement: (node) => check(node, node.value.raw),
      JSXText: (node) => check(node, node.value),
    };
  },
};

const plugin = { rules: { "no-raw-colour": rule } };
export default plugin;
