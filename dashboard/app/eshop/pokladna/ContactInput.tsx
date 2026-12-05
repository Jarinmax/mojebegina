"use client";

// Telefon a e-mail v pokladně (Lucie 5. 12. 2026): kontrola hned v kroku 1,
// srozumitelná hláška pod políčkem a u e-mailu návrh opravy překlepu.
import { useEffect, useRef, useState } from "react";
import { checkEmail, checkPhone, suggestEmail } from "@/lib/eshop/contactValidation";

type Props = {
  kind: "email" | "phone";
  id: string;
  name: string;
  label: string;
  autoComplete: string;
  value: string;
  onChange: (value: string) => void;
  inputClass: string;
  labelClass: string;
};

export default function ContactInput({ kind, id, name, label, autoComplete, value, onChange, inputClass, labelClass }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  const [touched, setTouched] = useState(false);
  const trimmed = value.trim();
  const check = kind === "email" ? checkEmail(trimmed) : checkPhone(trimmed);
  const error = trimmed && !check.ok ? check.error : null;
  const suggestion = kind === "email" && trimmed && check.ok ? suggestEmail(trimmed) : null;

  // Prohlížeč pak nepustí do kroku 2 (checkValidity) a ukáže stejnou hlášku.
  useEffect(() => {
    ref.current?.setCustomValidity(error ?? "");
  }, [error]);

  const showError = Boolean(error) && touched;
  return (
    <div>
      <label htmlFor={id} className={labelClass}>{label}</label>
      <input
        ref={ref}
        id={id}
        name={name}
        type={kind === "email" ? "email" : "tel"}
        inputMode={kind === "email" ? "email" : "tel"}
        autoComplete={autoComplete}
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => setTouched(true)}
        onInvalid={() => setTouched(true)}
        aria-invalid={showError || undefined}
        aria-describedby={showError || suggestion ? `${id}-hint` : undefined}
        className={`${inputClass}${showError ? " border-red-500 focus:border-red-500" : ""}`}
      />
      {showError && (
        <p id={`${id}-hint`} className="mt-1 text-sm text-red-700">{error}</p>
      )}
      {!showError && suggestion && (
        <p id={`${id}-hint`} className="mt-1 text-sm text-neutral-700">
          Nemysleli jste{" "}
          <button type="button" onClick={() => onChange(suggestion)} className="font-semibold text-begina-primary-700 underline underline-offset-2">
            {suggestion}
          </button>
          ?
        </p>
      )}
    </div>
  );
}
