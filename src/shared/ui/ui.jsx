import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Battery, Check, ChevronLeft, ChevronRight, CircleCheck, Cpu, Eye, EyeOff, Laptop, MemoryStick, Monitor } from "lucide-react";
import { formFieldError } from "../../domain/validation.js";

export function Field({ label, htmlFor, required, hint, error, aside, children, className = "" }) {
  const errorId = htmlFor ? `${htmlFor}-error` : undefined;
  const fieldRef = useRef(null);
  const [touched, setTouched] = useState(false);
  const [blurError, setBlurError] = useState("");
  const [limitMessage, setLimitMessage] = useState("");
  const fieldLabel = () => fieldRef.current?.querySelector(".field__label")?.textContent?.replace(/\*\s*\(obligatorio\)/i, "").trim();
  const validateControl = (event) => {
    const target = event.target;
    if (!target || !["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
    // A Field may contain a country selector plus a phone input. Only validate the
    // control associated with this Field's label.
    if (htmlFor && target.id !== htmlFor) return;
    if (target.type === "search" || target.readOnly || target.disabled) return;
    const nextError = formFieldError(target, { label: fieldLabel(), required });
    setBlurError(nextError);

  };
  const showCharacterLimitIfExceeded = (event, target, insertedText) => {
    const maximum = Number(target.maxLength) > 0 ? Number(target.maxLength) : null;
    if (!maximum) return false;
    let selectionStart = target.value.length;
    let selectionEnd = target.value.length;
    try {
      selectionStart = target.selectionStart ?? selectionStart;
      selectionEnd = target.selectionEnd ?? selectionEnd;
    } catch { /* Number inputs do not expose selection offsets. */ }
    const nextLength = target.value.length - (selectionEnd - selectionStart) + insertedText.length;
    if (nextLength <= maximum) return false;
    event.preventDefault();
    setLimitMessage(`M\u00e1ximo ${maximum} caracteres.`);
    return true;
  };
  const handleLimitKeyDown = (event) => {
    const target = event.target;
    if (!target || !["INPUT", "TEXTAREA"].includes(target.tagName)) return;
    if ((htmlFor && target.id !== htmlFor) || target.readOnly || target.disabled) return;
    if (event.key === "Backspace" || event.key === "Delete") {
      setLimitMessage("");
      return;
    }
    if (event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey) return;
    if (showCharacterLimitIfExceeded(event, target, event.key)) return;
    const numericInput = target.type === "number" || ["decimal", "numeric"].includes(target.inputMode);
    if (numericInput && target.max) {
      let start = target.value.length;
      let end = target.value.length;
      try {
        start = target.selectionStart ?? start;
        end = target.selectionEnd ?? end;
      } catch { /* Number inputs do not expose selection offsets. */ }
      const candidate = `${target.value.slice(0, start)}${event.key}${target.value.slice(end)}`;
      const numericValue = Number(candidate);
      if (candidate && Number.isFinite(numericValue) && numericValue > Number(target.max)) {
        event.preventDefault();
        setLimitMessage(`M\u00e1ximo ${target.max}.`);
      }
    }
  };
  const handleLimitPaste = (event) => {
    const target = event.target;
    if (!target || !["INPUT", "TEXTAREA"].includes(target.tagName)) return;
    if ((htmlFor && target.id !== htmlFor) || target.readOnly || target.disabled) return;
    const insertedText = event.clipboardData?.getData("text/plain");
    if (insertedText) showCharacterLimitIfExceeded(event, target, insertedText);
  };
  const detectLimitAttempt = (event) => {
    const target = event.target;
    if (!target || !["INPUT", "TEXTAREA"].includes(target.tagName)) return;
    if ((htmlFor && target.id !== htmlFor) || target.readOnly || target.disabled) return;

    const nativeEvent = event.nativeEvent;
    const inputType = nativeEvent?.inputType || "";
    const maximum = Number(target.maxLength) > 0 ? Number(target.maxLength) : null;
    if (maximum && inputType.startsWith("insert")) {
      let selectionStart = target.value.length;
      let selectionEnd = target.value.length;
      try {
        selectionStart = target.selectionStart ?? selectionStart;
        selectionEnd = target.selectionEnd ?? selectionEnd;
      } catch { /* Number inputs do not expose selection offsets. */ }

      const pasted = nativeEvent?.dataTransfer?.getData?.("text/plain");
      const insertedText = nativeEvent?.data ?? pasted;
      const exceeds = insertedText == null
        ? target.value.length - (selectionEnd - selectionStart) >= maximum
        : target.value.length - (selectionEnd - selectionStart) + insertedText.length > maximum;
      if (exceeds) {
        event.preventDefault();
        setLimitMessage(`M\u00e1ximo ${maximum} caracteres.`);
        return;
      }
    }

    const numericInput = target.type === "number" || ["decimal", "numeric"].includes(target.inputMode);
    if (event.type === "change" && numericInput && target.max) {
      const maximumValue = Number(target.max);
      const enteredValue = Number(target.value);
      if (target.value !== "" && Number.isFinite(enteredValue) && enteredValue > maximumValue) {
        setLimitMessage(`M\u00e1ximo ${target.max}.`);
        return;
      }
    }
    setLimitMessage("");
  };
  const visibleError = touched ? blurError : error;
  const message = visibleError || limitMessage;
  const displayedError = message ? String(message).charAt(0).toLocaleUpperCase() + String(message).slice(1) : "";
  return (
    <div
      ref={fieldRef}
      className={`field ${className}`}
      onBlurCapture={(event) => {
        if (event.target?.tagName === "INPUT" || event.target?.tagName === "TEXTAREA" || event.target?.tagName === "SELECT") {
          setTouched(true);
          setLimitMessage("");
          validateControl(event);
        }
      }}
      onKeyDownCapture={handleLimitKeyDown}
      onPasteCapture={handleLimitPaste}
      onBeforeInputCapture={detectLimitAttempt}
      onChangeCapture={(event) => {
        const target = event.target;
        if (!target || !["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
        if (htmlFor && target.id !== htmlFor) return;
        detectLimitAttempt(event);
        if (touched) validateControl(event);
      }}
    >
      {(label || aside) && (
        <div className="field__top">
          {label && (
            <label htmlFor={htmlFor} className="field__label">
              {label}
              {required && <span className="field__req"> *<span className="vh"> (obligatorio)</span></span>}
            </label>
          )}
          {aside}
        </div>
      )}
      {children}
      {message ? (
        <p className="field__error" id={errorId} role="alert">{displayedError}</p>
      ) : (
        hint && <p className="field__hint">{hint}</p>
      )}
    </div>
  );
}

export function InputIcon({ icon: Icon, suffix, children }) {
  return (
    <div className={`input-wrap${suffix ? " input-wrap--suffix" : ""}`}>
      {Icon && <Icon size={18} className="input-wrap__icon" aria-hidden="true" />}
      {children}
      {suffix && <span className="input-wrap__suffix">{suffix}</span>}
    </div>
  );
}

export function PasswordInput({ id, value, onChange, icon, autoComplete = "current-password", placeholder, invalid, maxLength = 1024 }) {
  const [show, setShow] = useState(false);
  return (
    <InputIcon icon={icon}>
      <input
        id={id}
        className="input input--icon input--action"
        type={show ? "text" : "password"}
        value={value}
        onChange={onChange}
        autoComplete={autoComplete}
        maxLength={maxLength}
        placeholder={placeholder}
        aria-invalid={invalid || undefined}
      />
      <button
        type="button"
        className="input-wrap__action"
        onClick={() => setShow((v) => !v)}
        aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"}
      >
        {show ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </InputIcon>
  );
}

export function BackLink({ to, children }) {
  return (
    <Link to={to} className="back-link">
      <ArrowLeft size={16} aria-hidden="true" /> {children}
    </Link>
  );
}

const itemIcons = { laptop: Laptop, monitor: Monitor, chip: Cpu, battery: Battery, ram: MemoryStick, done: CircleCheck };

export function ItemIcon({ name, size = 20 }) {
  const Icon = itemIcons[name] || Cpu;
  return <Icon size={size} aria-hidden="true" />;
}

/**
 * Páginas visibles: primera, última y las vecinas de la actual; "gap" marca los saltos.
 * Con muchas páginas (p. ej. 110) no se dibuja un botón por página.
 */
export function pageWindow(page, pages, radius = 1) {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const visible = new Set([1, pages]);
  for (let n = page - radius; n <= page + radius; n += 1) if (n >= 1 && n <= pages) visible.add(n);
  const sorted = [...visible].sort((a, b) => a - b);
  const items = [];
  sorted.forEach((n, i) => {
    if (i > 0 && n - sorted[i - 1] === 2) items.push(n - 1);
    else if (i > 0 && n - sorted[i - 1] > 2) items.push(`gap-${n}`);
    items.push(n);
  });
  return items;
}

export function Pagination({ page, pages, onChange, label }) {
  if (pages <= 1) return label ? <p className="pager__label">{label}</p> : null;
  return (
    <div className="pager">
      {label && <p className="pager__label">{label}</p>}
      <nav className="pager__nav" aria-label="Paginación">
        <button type="button" className="pager__btn" disabled={page === 1} onClick={() => onChange(page - 1)} aria-label="Página anterior">
          <ChevronLeft size={16} />
        </button>
        {pageWindow(page, pages).map((n) => (typeof n === "string" ? (
          <span key={n} className="pager__gap" aria-hidden="true">…</span>
        ) : (
          <button
            key={n}
            type="button"
            className={`pager__btn${n === page ? " is-active" : ""}`}
            aria-current={n === page ? "page" : undefined}
            onClick={() => onChange(n)}
          >
            {n}
          </button>
        )))}
        <button type="button" className="pager__btn" disabled={page === pages} onClick={() => onChange(page + 1)} aria-label="Página siguiente">
          <ChevronRight size={16} />
        </button>
      </nav>
    </div>
  );
}

/** Aviso breve que desaparece solo. */
export function Toast({ message, onDone }) {
  useEffect(() => {
    if (!message) return undefined;
    const t = setTimeout(onDone, 3200);
    return () => clearTimeout(t);
  }, [message, onDone]);
  if (!message) return null;
  return (
    <div className="toast" role="status">
      <Check size={16} aria-hidden="true" /> {message}
    </div>
  );
}
