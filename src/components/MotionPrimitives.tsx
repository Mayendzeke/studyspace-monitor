import React from "react";

export function MotionNumber({ value, className = "" }: { value: React.ReactNode; className?: string }) {
  return <span key={String(value)} className={`ss-motion-number ${className}`}>{value}</span>;
}

export function MotionSuccessMark({ complete, label = "Completed" }: { complete: boolean; label?: string }) {
  return <svg className={`ss-motion-success ${complete ? "is-complete" : ""}`} viewBox="0 0 24 24" width="22" height="22" role="img" aria-label={complete ? label : "Not complete"} aria-hidden={!complete}>
    <path d="m5 12.5 4.2 4.2L19 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>;
}

export function MotionCheckbox({
  checked, onChange, label, disabled = false, id,
}: {
  checked: boolean; onChange: (checked: boolean) => void; label: React.ReactNode; disabled?: boolean; id: string;
}) {
  return <label className="ss-motion-checkbox" htmlFor={id}>
    <input id={id} type="checkbox" checked={checked} disabled={disabled} onChange={event => onChange(event.currentTarget.checked)} />
    <span className="ss-motion-checkbox-mark" aria-hidden="true" />
    <span>{label}</span>
  </label>;
}

export function MotionLikeButton({ label = "Like", defaultPressed = false }: { label?: string; defaultPressed?: boolean }) {
  const [pressed, setPressed] = React.useState(defaultPressed);
  return <button type="button" className="ss-motion-like" aria-pressed={pressed} onClick={() => setPressed(value => !value)}>
    <span aria-hidden="true">{pressed ? "♥" : "♡"}</span> {label}
  </button>;
}

export function MotionToast({
  open, message, tone = "success", onDismiss,
}: {
  open: boolean; message: string; tone?: "success" | "error" | "info"; onDismiss: () => void;
}) {
  if (!open) return null;
  return <div className={`ss-motion-toast ss-motion-toast-${tone}`} role={tone === "error" ? "alert" : "status"} aria-live={tone === "error" ? "assertive" : "polite"}>
    <span>{message}</span>
    <button type="button" onClick={onDismiss} aria-label="Dismiss notification">×</button>
  </div>;
}

export function MotionDropdown({
  label, children,
}: {
  label: string; children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);
  return <div className="ss-motion-dropdown-root">
    <button type="button" aria-expanded={open} onClick={() => setOpen(value => !value)}>
      {label} <span className="ss-motion-plus" aria-hidden="true">＋</span>
    </button>
    {open && <div className="ss-motion-dropdown" role="group">{children}</div>}
  </div>;
}

export function MotionConfetti({ active, children }: { active: boolean; children: React.ReactNode }) {
  return <div className={`ss-motion-confetti ${active ? "is-celebrating" : ""}`}>{children}</div>;
}
