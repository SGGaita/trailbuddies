import { formatTime, handAngles } from "@trailbuddies/domain";
import { art } from "@trailbuddies/tokens";

/** Centre of the 200 x 200 face. */
export const C = 100;
/** How far each hand reaches from the centre (as in the kids-clock art: 54% and 70% of the radius). */
export const HOUR_LEN = 54;
export const MIN_LEN = 70;

/**
 * The hand pictures: size in px, and the centre of the round knob they turn on. Each is
 * scaled so its tip reaches HOUR_LEN / MIN_LEN from the centre of the face.
 */
const HANDS = {
  h: { src: "/art/clock/hour.webp", w: 91, h: 260, px: 44, py: 227, len: HOUR_LEN },
  m: { src: "/art/clock/minute.webp", w: 90, h: 310, px: 44.5, py: 274, len: MIN_LEN },
};

/** A hand picture turned to `deg` around the face centre. */
export function Hand({ which, deg, ...rest }) {
  const a = HANDS[which];
  const k = a.len / a.py; // the tip is at y = 0 in the picture
  return (
    <image
      href={a.src}
      x={C - a.px * k}
      y={C - a.py * k}
      width={a.w * k}
      height={a.h * k}
      transform={`rotate(${deg} ${C} ${C})`}
      preserveAspectRatio="none"
      {...rest}
    />
  );
}

/** The face picture, for drawing inside a 200 x 200 SVG. */
export const Face = () => <image href="/art/clock/face.webp" x={0} y={0} width={200} height={200} />;

/** The cap over the knobs. */
export const Cap = () => (
  <>
    <circle cx={C} cy={C} r={5} fill={art.clock.hub} />
    <circle cx={C} cy={C} r={2.5} fill={art.clock.cap} />
  </>
);

/**
 * A still clock showing a time: an item's picture when the item is a time ("half past
 * three"). Sized like an emoji (1em) unless told otherwise.
 * @param {{ time: { h: number, m: number }, size?: string | number }} props
 */
export default function ClockArt({ time, size = "1em" }) {
  const a = handAngles(time);
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} role="img" aria-label={`Clock showing ${formatTime(time)}`} style={{ display: "inline-block", verticalAlign: "middle" }}>
      <Face />
      <Hand which="h" deg={a.hour} />
      <Hand which="m" deg={a.minute} />
      <Cap />
    </svg>
  );
}
