/**
 * The five moments. Each one is the same markup rendered twice with two CSS recipes.
 * The recipe strings below are the exact CSS that runs on the page (the player injects them),
 * so what the visitor reads is what the visitor sees.
 *
 * Default recipes are reconstructed by hand from the "Aggressive Escalation Triggers" list in
 * Emil Kowalski's review-animations skill. They are not recorded agent runs.
 * Skills recipes use values from review-animations STANDARDS.md (vendored in src/skills/emil).
 */

export type MomentId = "modal" | "dropdown" | "toast" | "list" | "button";

export type Fix = {
  before: string;
  after: string;
  why: string;
  /** Where the rule comes from in the vendored skill files. */
  rule: string;
};

export type Tier = { tier: string; points: string[] };

export type Moment = {
  id: MomentId;
  title: string;
  /** One line on what to watch. */
  watch: string;
  defaultCss: string;
  skillsCss: string;
  fixes: Fix[];
  /** Hand-written sample review in the skill's output format, shown when live review is off. */
  sample: { tiers: Tier[]; decision: "Block" | "Approve" };
};

export const RULES = {
  s3: "Standard 3: Responsive easing",
  s4: "Standard 4: Sub-300ms UI",
  s5: "Standard 5: Origin and physical correctness",
  s6: "Standard 6: Interruptibility",
  s7: "Standard 7: GPU-only properties",
  s8: "Standard 8: Accessibility",
  s9: "Standard 9: Asymmetric enter/exit",
  all: "Escalation trigger: transition: all",
  easing: "STANDARDS.md: Easing (strong custom curves)",
  duration: "STANDARDS.md: Duration table",
  physicality: "STANDARDS.md: Physicality",
  press: "STANDARDS.md: Physicality (button press feedback)",
  stagger: "STANDARDS.md: Stagger",
  interrupt: "STANDARDS.md: Interruptibility (@starting-style)",
  cohesion: "STANDARDS.md: Cohesion (Sonner 400ms ease)",
  a11y: "STANDARDS.md: Accessibility",
} as const;

export const MOMENTS: Moment[] = [
  {
    id: "modal",
    title: "Modal",
    watch: "Left grows out of a dot and starts slow. Right is already moving on frame one and lands softly.",
    defaultCss: `.backdrop {
  opacity: 0;
  transition: all 400ms ease-in;
}
.backdrop[data-open] { opacity: 1; }

.modal {
  opacity: 0;
  transform: scale(0);
  transition: all 400ms ease-in;
}
.modal[data-open] {
  opacity: 1;
  transform: scale(1);
}`,
    skillsCss: `.backdrop {
  opacity: 0;
  transition: opacity 250ms var(--ease-out);
}
.backdrop[data-open] { opacity: 1; }

.modal {
  opacity: 0;
  transform: scale(0.96);
  transform-origin: center; /* modals are exempt */
  transition: opacity 250ms var(--ease-out),
    transform 250ms var(--ease-out);
}
.modal[data-open] {
  opacity: 1;
  transform: scale(1);
}
/* the exit is a system response: snap it */
.modal:not([data-open]) { transition-duration: 150ms; }

@media (prefers-reduced-motion: reduce) {
  .modal { transform: none; }
}`,
    fixes: [
      { before: "transition: all 400ms", after: "transition: opacity 250ms, transform 250ms", why: "Name the properties; `all` animates anything that changes, off the GPU", rule: RULES.all },
      { before: "ease-in on enter", after: "var(--ease-out): cubic-bezier(0.23, 1, 0.32, 1)", why: "ease-in delays the moment the user watches most", rule: RULES.s3 },
      { before: "transform: scale(0)", after: "transform: scale(0.96); opacity: 0", why: "Nothing appears from nothing", rule: RULES.s5 },
      { before: "400ms enter and exit", after: "250ms enter, 150ms exit", why: "Modals sit in the 200 to 500ms band; the exit is a system response and can snap", rule: RULES.duration },
      { before: "no reduced-motion variant", after: "@media (prefers-reduced-motion: reduce) { transform: none }", why: "Gentler, not zero: keep the fade, drop the movement", rule: RULES.s8 },
    ],
    sample: {
      tiers: [
        { tier: "Feel-breaking regressions", points: ["`ease-in` on an entering modal delays the first frames the user is watching.", "`scale(0)` makes the dialog grow out of a point; it looks like it came from nowhere."] },
        { tier: "Performance", points: ["`transition: all` will animate any property that changes later, including layout ones."] },
        { tier: "Interruptibility & timing", points: ["Enter and exit share 400ms. The close is a system response and should snap faster than the open."] },
        { tier: "Accessibility", points: ["No `prefers-reduced-motion` handling on a scaling element."] },
      ],
      decision: "Block",
    },
  },
  {
    id: "dropdown",
    title: "Dropdown",
    watch: "Turn on Slow motion. Left blooms from its own center; right unfolds from the button that opened it.",
    defaultCss: `.menu {
  opacity: 0;
  transform: scale(0);
  transform-origin: center;
  transition: all 350ms ease-in;
}
.menu[data-open] {
  opacity: 1;
  transform: scale(1);
}`,
    skillsCss: `.menu {
  opacity: 0;
  transform: scale(0.96);
  transform-origin: top left; /* the trigger */
  transition: opacity 180ms var(--ease-out),
    transform 180ms var(--ease-out);
}
.menu[data-open] {
  opacity: 1;
  transform: scale(1);
}

@media (prefers-reduced-motion: reduce) {
  .menu { transform: none; }
}`,
    fixes: [
      { before: "transform-origin: center", after: "transform-origin: top left (the trigger)", why: "Popovers and dropdowns scale from their trigger, not center", rule: RULES.s5 },
      { before: "350ms", after: "180ms", why: "Dropdowns live in 150 to 250ms; UI stays under 300ms", rule: RULES.s4 },
      { before: "ease-in", after: "var(--ease-out)", why: "Starts fast, so the menu feels like it answered the click", rule: RULES.s3 },
      { before: "transform: scale(0)", after: "transform: scale(0.96); opacity: 0", why: "Never scale from zero; start at 0.9 to 0.97 plus opacity", rule: RULES.physicality },
      { before: "transition: all", after: "transition: opacity, transform", why: "Only GPU properties, named explicitly", rule: RULES.all },
    ],
    sample: {
      tiers: [
        { tier: "Feel-breaking regressions", points: ["`ease-in` at 350ms makes the menu feel like it lags the click.", "`scale(0)` entrance."] },
        { tier: "Performance", points: ["`transition: all` on a frequently opened menu."] },
        { tier: "Origin, physicality & cohesion", points: ["`transform-origin: center` on a trigger-anchored dropdown. It should grow out of the button, top left here."] },
        { tier: "Accessibility", points: ["No reduced-motion variant for the scale."] },
      ],
      decision: "Block",
    },
  },
  {
    id: "toast",
    title: "Toast stack",
    watch: "Click Add toast fast. Left: each entrance replays a keyframe from the bottom and the stack jumps. Right: toasts retarget from wherever they are.",
    defaultCss: `.toast {
  transform: translateY(calc(var(--i) * -110%));
  animation: toast-slide 400ms ease-in;
}
@keyframes toast-slide {
  from { transform: translateY(100%); opacity: 0; }
}`,
    skillsCss: `.toast {
  opacity: 1;
  transform: translateY(calc(var(--i) * -110%));
  transition: opacity 400ms ease, transform 400ms ease;
  @starting-style {
    opacity: 0;
    transform: translateY(100%);
  }
}

@media (prefers-reduced-motion: reduce) {
  .toast {
    transition: opacity 400ms ease;
    @starting-style { transform: translateY(calc(var(--i) * -110%)); }
  }
}`,
    fixes: [
      { before: "@keyframes toast-slide", after: "transition + @starting-style", why: "Keyframes restart from zero; transitions retarget from the current state when toasts arrive fast", rule: RULES.s6 },
      { before: "stack offset not animated (snaps)", after: "transform transition on the offset", why: "Older toasts glide up instead of teleporting", rule: RULES.interrupt },
      { before: "400ms ease-in", after: "400ms ease", why: "Sonner exception: toasts use 400ms ease to feel elegant", rule: RULES.cohesion },
      { before: "no reduced-motion variant", after: "fade only under prefers-reduced-motion", why: "Keep opacity, drop movement", rule: RULES.s8 },
    ],
    sample: {
      tiers: [
        { tier: "Feel-breaking regressions", points: ["`ease-in` on a toast entrance."] },
        { tier: "Interruptibility & timing", points: ["Keyframes on a rapidly added element: every entrance starts from zero and the stack offset snaps instead of retargeting. Use a transition with `@starting-style`."] },
        { tier: "Accessibility", points: ["Movement is not gated by `prefers-reduced-motion`."] },
      ],
      decision: "Block",
    },
  },
  {
    id: "list",
    title: "List entrance",
    watch: "Left: every row inflates at once, pushing layout. Right: rows rise 8px in a short, uneven cascade.",
    defaultCss: `.row {
  animation: row-grow 400ms ease-in both;
}
@keyframes row-grow {
  from { opacity: 0; height: 0; margin-bottom: 0; }
  to { opacity: 1; height: 40px; margin-bottom: 6px; }
}`,
    skillsCss: `.row {
  opacity: 0;
  transform: translateY(8px);
  animation: row-rise 300ms var(--ease-out) forwards;
}
.row:nth-child(2) { animation-delay: 40ms; }
.row:nth-child(3) { animation-delay: 90ms; }
.row:nth-child(4) { animation-delay: 130ms; }
.row:nth-child(5) { animation-delay: 180ms; }
.row:nth-child(6) { animation-delay: 220ms; }
@keyframes row-rise {
  to { opacity: 1; transform: translateY(0); }
}

@media (prefers-reduced-motion: reduce) {
  .row { transform: none; }
}`,
    fixes: [
      { before: "animates height and margin-bottom", after: "transform: translateY(8px) + opacity", why: "Layout properties trigger layout, paint and composite every frame", rule: RULES.s7 },
      { before: "every row at once", after: "40 to 50ms uneven stagger (0, 40, 90, 130, 180, 220ms)", why: "Group entrances stagger 30 to 80ms, non-uniform, one entrance per container", rule: RULES.stagger },
      { before: "400ms ease-in", after: "300ms var(--ease-out)", why: "Entering elements start fast", rule: RULES.s3 },
      { before: "no reduced-motion variant", after: "fade only", why: "Keep opacity, drop movement", rule: RULES.s8 },
    ],
    sample: {
      tiers: [
        { tier: "Feel-breaking regressions", points: ["`ease-in` on an entrance."] },
        { tier: "Performance", points: ["Animating `height` and `margin-bottom` re-lays out the whole list each frame. Use `transform` and `opacity`."] },
        { tier: "Origin, physicality & cohesion", points: ["Everything-at-once entrance where a 30 to 80ms non-uniform stagger belongs."] },
        { tier: "Accessibility", points: ["No reduced-motion variant."] },
      ],
      decision: "Block",
    },
  },
  {
    id: "button",
    title: "Button press",
    watch: "Hover and press each button. Left lifts on hover, even on touch, and squashes slowly both ways. Right gives a quick 0.97 press.",
    defaultCss: `.btn {
  transition: all 300ms ease-in;
}
.btn:hover {
  transform: translateY(-2px) scale(1.05);
}
.btn:active, .btn[data-pressed] {
  transform: scale(0.9);
}`,
    skillsCss: `.btn {
  transition: transform 160ms var(--ease-out),
    background-color 150ms ease;
}
.btn:active, .btn[data-pressed] {
  transform: scale(0.97);
}
@media (hover: hover) and (pointer: fine) {
  .btn:hover { background-color: var(--btn-hover); }
}`,
    fixes: [
      { before: "no subtle press, scale(0.9)", after: "transform: scale(0.97) on :active", why: "Press feedback is subtle: 0.95 to 0.98", rule: RULES.press },
      { before: "300ms ease-in, both ways", after: "160ms var(--ease-out)", why: "Button press feedback is 100 to 160ms; ease-in feels laggy", rule: RULES.duration },
      { before: "ungated :hover lift", after: "@media (hover: hover) and (pointer: fine), color only", why: "Touch fires false hovers on tap; hover is a tens-per-day action, reduce it", rule: RULES.s8 },
      { before: "transition: all", after: "transition: transform, background-color", why: "Name the properties", rule: RULES.all },
      { before: "symmetric press and release", after: "fast, light press that snaps back", why: "Symmetric slow timing on a press-and-release is a finding", rule: RULES.s9 },
    ],
    sample: {
      tiers: [
        { tier: "Feel-breaking regressions", points: ["`ease-in` at 300ms on a press: the button feels like it ignores the click."] },
        { tier: "Missed simplifications", points: ["The hover lift and 1.05 scale on a frequently seen button. Reduce to a color change."] },
        { tier: "Performance", points: ["`transition: all` on a pressable element."] },
        { tier: "Interruptibility & timing", points: ["Symmetric 300ms press and release."] },
        { tier: "Accessibility", points: ["Ungated `:hover` motion fires on touch taps."] },
      ],
      decision: "Block",
    },
  },
];

export function getMoment(id: string): Moment | undefined {
  return MOMENTS.find((m) => m.id === id);
}
