"use client";

import type { CSSProperties } from "react";
import type { MomentId } from "@/lib/moments";

export type Side = "default" | "skills";

export type StageState = {
  open: boolean;
  toasts: { id: number; n: number }[];
  listKey: number;
  pressed: boolean;
};

export type StageActions = {
  toggle: () => void;
  close: () => void;
  addToast: () => void;
};

const ROWS = [
  { name: "Invoice #1042", meta: "Paid", color: "oklch(0.85 0.1 150)" },
  { name: "Design review", meta: "2m", color: "oklch(0.85 0.09 250)" },
  { name: "Weekly sync notes", meta: "1h", color: "oklch(0.88 0.1 80)" },
  { name: "Onboarding checklist", meta: "3h", color: "oklch(0.85 0.09 320)" },
  { name: "Q4 roadmap draft", meta: "1d", color: "oklch(0.86 0.08 200)" },
  { name: "Brand refresh", meta: "2d", color: "oklch(0.87 0.09 30)" },
];

const TOAST_TEXT = ["Changes saved", "Link copied", "File uploaded", "Invite sent", "Draft archived"];

/** The same markup for both sides; only the injected recipe differs. */
export function Stage({ moment, side, state, actions }: { moment: MomentId; side: Side; state: StageState; actions: StageActions }) {
  const open = state.open ? "" : undefined;
  return (
    <div className="stage" data-side={side} data-moment={moment}>
      {moment === "modal" && (
        <>
          <button type="button" className="chip launch" onClick={actions.toggle}>
            Open dialog
          </button>
          <div className="backdrop" data-open={open} />
          <div className="modal surface" data-open={open} role="dialog" aria-label="Delete project?" aria-hidden={!state.open}>
            <h4>Delete project?</h4>
            <p>This removes the project and its 14 files for everyone on the team.</p>
            <div className="actions">
              <button type="button" className="chip" onClick={actions.close} tabIndex={state.open ? 0 : -1}>
                Cancel
              </button>
              <button type="button" className="chip dark" onClick={actions.close} tabIndex={state.open ? 0 : -1}>
                Delete
              </button>
            </div>
          </div>
        </>
      )}

      {moment === "dropdown" && (
        <>
          <button type="button" className="chip trigger" onClick={actions.toggle} aria-expanded={state.open}>
            Options ▾
          </button>
          <div className="ghost" aria-hidden>
            <div className="dot" />
            <span>transform-origin</span>
          </div>
          <ul className="menu surface" data-open={open} aria-hidden={!state.open}>
            <li>Rename</li>
            <li>Duplicate</li>
            <li>Move to folder</li>
            <li>Archive</li>
          </ul>
        </>
      )}

      {moment === "toast" && (
        <div className="toaster">
          {state.toasts.map((t, idx) => {
            const i = state.toasts.length - 1 - idx;
            return (
              <div key={t.id} className="toast surface" style={{ "--i": i, zIndex: 10 - i } as CSSProperties} data-gone={i > 2 ? "" : undefined}>
                <b>{TOAST_TEXT[t.n % TOAST_TEXT.length]}</b>
                <small>#{t.n + 1}</small>
              </div>
            );
          })}
        </div>
      )}

      {moment === "list" && (
        <div className="list" key={state.listKey}>
          {ROWS.map((r) => (
            <button type="button" key={r.name} className="row surface">
              <i style={{ background: r.color }} />
              {r.name}
              <small>{r.meta}</small>
            </button>
          ))}
        </div>
      )}

      {moment === "button" && (
        <div className="press-area">
          <button type="button" className="btn" data-pressed={state.pressed ? "" : undefined}>
            Save changes
          </button>
        </div>
      )}
    </div>
  );
}
