"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useEshopHref } from "@/components/eshop/EshopBase";
import { requestCodeAction, verifyCodeAction } from "../ucet/actions";

const inputClass = "w-full h-12 rounded-lg border border-neutral-300 px-3.5 text-base focus:outline-none focus:ring-2 focus:ring-[#A51C1C]/40";
const buttonClass = "w-full h-12 rounded-lg bg-[#A51C1C] hover:bg-[#8A1616] text-white text-base font-semibold disabled:opacity-60";

export default function LoginFlow() {
  const router = useRouter();
  const href = useEshopHref();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function sendCode() {
    setError(null);
    setInfo(null);
    start(async () => {
      const result = await requestCodeAction(email);
      if (!result.ok) return setError(result.error);
      setStep("code");
      setCode("");
    });
  }

  function verify() {
    setError(null);
    start(async () => {
      const result = await verifyCodeAction(email, code);
      if (!result.ok) return setError(result.error);
      router.replace(href("/ucet"));
      router.refresh();
    });
  }

  if (step === "email") {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendCode();
        }}
        className="flex flex-col gap-4"
      >
        <div>
          <h1 className="font-serif text-3xl mb-1">Přihlášení</h1>
          <p className="text-neutral-600">Bez hesla. Napište e-mail, na který objednáváte, a pošleme vám kód.</p>
        </div>
        <div>
          <label htmlFor="loginEmail" className="block text-sm text-neutral-600 mb-1.5">E-mail</label>
          <input id="loginEmail" type="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
        </div>
        {error && <p role="alert" className="text-sm text-[#A51C1C]">{error}</p>}
        <button type="submit" disabled={pending} className={buttonClass}>{pending ? "Posílám…" : "Poslat kód"}</button>
        <p className="text-sm text-neutral-600">Ještě jste u nás nenakupovali? Nevadí – účet se vytvoří sám.</p>
      </form>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        verify();
      }}
      className="flex flex-col gap-4"
    >
      <div>
        <h1 className="font-serif text-3xl mb-1">Zadejte kód</h1>
        <p className="text-neutral-600">Poslali jsme ho na <strong>{email}</strong>. Platí 15 minut. Když nedorazí, mrkněte i do spamu.</p>
      </div>
      <input
        aria-label="Kód z e-mailu"
        autoComplete="one-time-code"
        inputMode="numeric"
        maxLength={7}
        autoFocus
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ""))}
        className={`${inputClass} text-center text-2xl tracking-[0.5em] font-semibold h-14`}
        placeholder="••••••"
      />
      {error && <p role="alert" className="text-sm text-[#A51C1C]">{error}</p>}
      {info && <p className="text-sm text-neutral-600">{info}</p>}
      <button type="submit" disabled={pending} className={buttonClass}>{pending ? "Ověřuji…" : "Přihlásit se"}</button>
      <div className="flex justify-between text-sm">
        <button
          type="button"
          className="underline text-[#A51C1C] font-semibold"
          onClick={() => {
            sendCode();
            setInfo("Poslali jsme nový kód.");
          }}
        >
          Poslat kód znovu
        </button>
        <button type="button" className="underline text-neutral-600" onClick={() => setStep("email")}>Jiný e-mail</button>
      </div>
    </form>
  );
}
