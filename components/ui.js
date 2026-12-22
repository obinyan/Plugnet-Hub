"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import Icon from "@/components/Icon";

export function initials(name = "") {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || "") + (parts[1]?.[0] || "")).toUpperCase() || "P";
}

export function Avatar({ src, name, size = "", square = false }) {
  return <span className={`avatar ${size} ${square ? "square" : ""}`}>{src ? <img src={src} alt="" /> : initials(name)}</span>;
}

export function CopyButton({ value, label = "Copy", small = false }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(value); } catch {
      const t = document.createElement("textarea"); t.value = value; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); } catch {} t.remove();
    }
    setDone(true); setTimeout(() => setDone(false), 1600);
  };
  return <button type="button" className={`copy ${small ? "small" : ""}`} onClick={copy} aria-label={`${label} ${value}`}><Icon name={done ? "check" : "copy"} size={small ? 12 : 14} />{done ? "Copied" : label}</button>;
}

export function PasswordInput({ id, value, onChange, autoComplete = "current-password", minLength, placeholder }) {
  const [show, setShow] = useState(false);
  return <div className="password-wrap"><input id={id} type={show ? "text" : "password"} value={value} onChange={onChange} autoComplete={autoComplete} minLength={minLength} placeholder={placeholder} required /><button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"}>{show ? "Hide" : "Show"}</button></div>;
}

export function Notice({ kind = "info", children }) {
  if (!children) return null;
  return <p className={`notice ${kind}`} role={kind === "error" ? "alert" : "status"}>{children}</p>;
}

export function GoogleButton({ onClick, busy, children = "Continue with Google" }) {
  return <button type="button" className="btn google block" onClick={onClick} disabled={busy}>
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
    {children}</button>;
}

// ---- confirm dialog and toast, available anywhere under <UiProvider>
const UiContext = createContext({ confirm: async () => false, toast: () => {} });
export const useUi = () => useContext(UiContext);

export function UiProvider({ children }) {
  const [ask, setAsk] = useState(null);
  const [message, setMessage] = useState("");
  const timer = useRef(null);
  const confirm = useCallback((opts) => new Promise((resolve) => setAsk({ ...opts, resolve })), []);
  const toast = useCallback((text) => { setMessage(text); clearTimeout(timer.current); timer.current = setTimeout(() => setMessage(""), 2600); }, []);
  const close = (answer) => { ask?.resolve(answer); setAsk(null); };
  useEffect(() => {
    if (!ask) return;
    const onKey = (e) => { if (e.key === "Escape") close(false); };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  });
  return <UiContext.Provider value={{ confirm, toast }}>
    {children}
    {ask && <div className="dialog-back" onMouseDown={(e) => { if (e.target === e.currentTarget) close(false); }}>
      <div className="dialog glass" role="alertdialog" aria-modal="true" aria-labelledby="dialog-title">
        <h2 id="dialog-title">{ask.title}</h2>
        <p>{ask.message}</p>
        <div className="card-actions"><button type="button" className="btn small" onClick={() => close(false)}>Cancel</button><button type="button" autoFocus className={`btn small ${ask.danger ? "danger solid" : "primary"}`} onClick={() => close(true)}>{ask.confirmLabel || "OK"}</button></div>
      </div>
    </div>}
    {message && <div className="toast" role="status">{message}</div>}
  </UiContext.Provider>;
}

export function formatDate(value) {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
