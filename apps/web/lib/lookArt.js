/**
 * RWD-10: memory card backs and trail decorations drawn in code (an SVG art generator, so it may
 * use raw colours). Card backs fill a 0 0 100 100 square to its edges; decorations stand in the
 * middle of theirs. Staff can replace any of them with a picture in /admin ("look.<id>").
 */

const INK = "#3d3a4b";
const O = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
const star = (x, y, s, fill = "#ffc83d") =>
  `<path transform="translate(${x} ${y}) scale(${s})" d="M0-10l2.9 6.4 7 .8-5.2 4.7 1.4 6.9L0 5.3l-6.1 3.5 1.4-6.9-5.2-4.7 7-.8z" fill="${fill}"/>`;
const flower = (x, y, petal) =>
  `${[0, 72, 144, 216, 288].map((a) => `<circle cx="${x}" cy="${y - 9}" r="7" fill="${petal}" stroke="${INK}" stroke-width="2" transform="rotate(${a} ${x} ${y})"/>`).join("")}<circle cx="${x}" cy="${y}" r="6" fill="#ffc83d" stroke="${INK}" stroke-width="2"/>`;
const balloon = (x, y, fill) =>
  `<path d="M${x} ${y + 19}L50 92" stroke="${INK}" stroke-width="2" fill="none"/><ellipse cx="${x}" cy="${y}" rx="15" ry="18" fill="${fill}" ${O}/><path d="M${x - 6} ${y - 8}c1-3 3-4 5-5" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none"/>`;

/** @type {Record<string, string>} */
const ART = {
  "cards-space": `<rect width="100" height="100" fill="#2b3f73"/>${star(18, 20, 0.9)}${star(82, 26, 0.6, "#ffffff")}${star(24, 80, 0.6, "#ffffff")}${star(80, 82, 0.9)}<circle cx="50" cy="50" r="18" fill="#ff8755" stroke="#fff" stroke-width="3"/><ellipse cx="50" cy="50" rx="31" ry="8" fill="none" stroke="#ffe7a8" stroke-width="5" transform="rotate(-18 50 50)"/>`,
  "cards-ocean": `<rect width="100" height="100" fill="#168be8"/><path d="M0 24q12.5-12 25 0t25 0 25 0 25 0M0 88q12.5-12 25 0t25 0 25 0 25 0" stroke="#bfe3f5" stroke-width="5" fill="none"/><path d="M24 54c12-18 38-18 48 0-10 18-36 18-48 0z" fill="#ffc83d" stroke="#fff" stroke-width="3"/><path d="M26 54L12 42v24z" fill="#ffc83d" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><circle cx="60" cy="50" r="3.5" fill="${INK}"/><circle cx="82" cy="40" r="4" fill="#fff"/><circle cx="88" cy="30" r="2.5" fill="#fff"/>`,
  "cards-jungle": `<rect width="100" height="100" fill="#27804a"/><path d="M0 0c26 2 38 14 38 36C16 36 2 24 0 0zM100 0c-26 2-38 14-38 36 22 0 36-12 38-36zM0 100c26-2 38-14 38-36C16 64 2 76 0 100zM100 100c-26-2-38-14-38-36 22 0 36 12 38 36z" fill="#43b66a" stroke="#8fd3a3" stroke-width="2.5"/><path d="M0 0l32 30M100 0L68 30M0 100l32-30M100 100L68 70" stroke="#8fd3a3" stroke-width="2.5"/><g transform="translate(50 50)">${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="-12" rx="7" ry="11" fill="#ff8755" stroke="#fff" stroke-width="2" transform="rotate(${a})"/>`).join("")}<circle r="6" fill="#ffc83d"/></g>`,
  "cards-candy": `<rect width="100" height="100" fill="#f4a3c8"/><path d="M-10 30L30-10M-10 70L70-10M-10 110L110-10M30 110l80-80M70 110l40-40" stroke="#fbd3e4" stroke-width="9"/><path d="M30 50L12 36v28zM70 50l18-14v28z" fill="#a879e8" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><circle cx="50" cy="50" r="22" fill="#a879e8" stroke="#fff" stroke-width="3"/><path d="M50 50m-13 0a13 13 0 0 1 26 0 9 9 0 0 1-18 0 5 5 0 0 1 10 0" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`,
  "trail-flowers": `<path d="M30 90V52M52 90V36M74 90V56" stroke="#27804a" stroke-width="4" stroke-linecap="round"/><path d="M52 78c-8-2-12-7-12-13 7 1 12 6 12 13zM74 82c7-2 10-6 10-11-6 1-10 5-10 11z" fill="#43b66a"/>${flower(30, 46, "#ff8755")}${flower(52, 28, "#c7a4f5")}${flower(74, 50, "#f4a3c8")}`,
  "trail-flags": `<path d="M36 92V10" stroke="#8a5a33" stroke-width="6" stroke-linecap="round"/><path d="M39 14c14-7 26 7 42 0v32c-16 7-28-7-42 0z" fill="#e8664a" ${O}/>${star(60, 30, 0.95)}`,
  "trail-balloons": `${balloon(27, 40, "#168be8")}${balloon(73, 40, "#43b66a")}${balloon(50, 26, "#e8664a")}<path d="M44 92h12" ${O}/>`,
  "trail-lanterns": `<path d="M30 92V14h34v10" stroke="#8a5a33" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="64" cy="48" r="28" fill="#ffc83d" opacity=".28"/><path d="M54 28h20M54 68h20" ${O}/><rect x="49" y="30" width="30" height="36" rx="10" fill="#ffc83d" ${O}/><path d="M64 38c6 7 7 10 7 14a7 7 0 0 1-14 0c0-4 1-7 7-14z" fill="#ff8755"/>`,
};

/** SVG markup for a look, without the outer <svg>; "" if unknown. @param {string} id */
export const lookSvg = (id) => ART[id] || "";
