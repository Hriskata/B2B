"use client";

import Link from "next/link";
import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { Field, FormMessage } from "@/components/form-parts";
import { getFormText, translateMessage } from "@/i18n/forms";
import { localePath, type Lang } from "@/i18n";
import { TrackOnMount } from "@/components/track-link";
import { Turnstile } from "@/components/turnstile";
import { trackEvent } from "@/lib/analytics-events";
import { DEFAULT_COUNTRY, ruleFor, type CountryOption } from "@/lib/company-number";
import { initialFormState, type FormState } from "@/lib/form-state";
import { PASSWORD_RULES_TEXT } from "@/lib/password-policy";
import { checkRegisterStepOneAction, registerAction } from "./actions";

// Step 1: the person and the login. Step 2: the company.
const STEP_ONE_FIELDS = ["fullName", "email", "password", "passwordConfirm"];

// One form for both steps: the step 1 inputs stay mounted (only hidden), so
// the final submit sends everything and the server checks it all again.
export function RegisterForm({
  siteKey,
  countries,
  lang = "bg",
}: {
  siteKey: string;
  countries: CountryOption[];
  lang?: Lang;
}) {
  const t = getFormText(lang);
  const [state, register, registering] = useActionState(registerAction, initialFormState);
  const [stepOneState, setStepOneState] = useState<FormState>(initialFormState);
  const [step, setStep] = useState<1 | 2>(1);
  const [country, setCountry] = useState<string>(DEFAULT_COUNTRY);
  const [checking, startChecking] = useTransition();
  const [seenNonce, setSeenNonce] = useState(state.nonce);
  const formRef = useRef<HTMLFormElement>(null);
  // Grows when the step changes by the user's action (0 on the first render).
  const [stepChanges, setStepChanges] = useState(0);

  // The button that was pressed disappears with its step: put the focus on
  // the first field of the new step instead of losing it.
  // With an error on step 1, the focus goes to the first field that has it.
  useEffect(() => {
    const withError =
      step === 1 ? STEP_ONE_FIELDS.find((name) => stepOneState.fieldErrors?.[name]) : undefined;
    if (withError) {
      document.getElementById(`f-${withError}`)?.focus();
      return;
    }
    if (stepChanges === 0) return;
    document.getElementById(step === 1 ? "f-fullName" : "f-country")?.focus();
  }, [stepChanges, step, stepOneState]);

  // The final submit can still fail on a step 1 field: show it on step 1.
  if (state.nonce !== seenNonce) {
    setSeenNonce(state.nonce);
    if (STEP_ONE_FIELDS.some((name) => state.fieldErrors?.[name])) {
      setStepOneState(state);
      setStepChanges((n) => n + 1);
      setStep(1);
    }
  }

  if (state.status === "success") {
    return (
      <>
        <TrackOnMount event="registration_completed" />
        <FormMessage state={state} />
      </>
    );
  }

  const rule = ruleFor(country, lang);

  function checkStepOne() {
    if (!formRef.current) return;
    const data = new FormData(formRef.current);
    startChecking(async () => {
      const result = await checkRegisterStepOneAction(stepOneState, data);
      setStepOneState(result);
      if (result.status === "success") {
        trackEvent("registration_started");
        setStepChanges((n) => n + 1);
        setStep(2);
      }
    });
  }

  // Submitted without a form action, so React does not reset the inputs of
  // the hidden step.
  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step === 1) {
      checkStepOne();
      return;
    }
    const data = new FormData(event.currentTarget);
    startTransition(() => register(data));
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="lang" value={lang} />
      {/* Announced by screen readers when the step changes. */}
      <p className="text-sm text-secondary" aria-live="polite">
        {step === 1 ? t.register.step1 : t.register.step2}
      </p>

      <div className={step === 1 ? "flex flex-col gap-4" : "hidden"}>
        <FormMessage state={stepOneState} />
        <Field
          name="fullName"
          label={t.fullName}
          autoComplete="name"
          state={stepOneState}
          maxLength={120}
        />
        <Field
          name="email"
          label={t.email}
          type="email"
          autoComplete="email"
          state={stepOneState}
          maxLength={254}
        />
        <Field
          name="password"
          label={t.password}
          type="password"
          autoComplete="new-password"
          hint={translateMessage(lang, PASSWORD_RULES_TEXT)}
          state={stepOneState}
          maxLength={128}
        />
        <Field
          name="passwordConfirm"
          label={t.repeatPassword}
          type="password"
          autoComplete="new-password"
          state={stepOneState}
          maxLength={128}
        />
        <button type="submit" disabled={checking} className="btn btn-primary">
          {checking ? t.wait : t.register.next}
        </button>
      </div>

      <div className={step === 2 ? "flex flex-col gap-4" : "hidden"}>
        <FormMessage state={state} />
        <div className="flex flex-col gap-1">
          <label htmlFor="f-country" className="font-medium">
            {t.register.country}
          </label>
          <select
            id="f-country"
            name="country"
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            autoComplete="country"
            aria-invalid={state.fieldErrors?.country ? true : undefined}
            aria-describedby={state.fieldErrors?.country ? "f-country-error" : undefined}
            className="input"
          >
            {countries.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
          {state.fieldErrors?.country && (
            <p id="f-country-error" role="alert" className="text-sm text-ember-300">
              {state.fieldErrors.country}
            </p>
          )}
        </div>
        <Field
          name="companyName"
          label={t.register.companyName}
          autoComplete="organization"
          state={state}
          maxLength={200}
        />
        {/* A new country means a new format: the field starts empty. */}
        <Field
          key={country}
          name="companyNumber"
          label={rule.label}
          inputMode={rule.kind === "eik" || rule.kind === "ein" ? "numeric" : "text"}
          hint={rule.hint}
          state={state}
          maxLength={rule.maxLength}
        />
        {step === 2 && <Turnstile siteKey={siteKey} resetKey={state.nonce} lang={lang} />}
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              setStepChanges((n) => n + 1);
              setStep(1);
            }}
            className="btn btn-secondary"
          >
            {t.register.back}
          </button>
          <button type="submit" disabled={registering} className="btn btn-primary">
            {registering ? t.wait : t.register.submit}
          </button>
        </div>
      </div>

      <p className="text-sm">
        {t.register.haveAccount}{" "}
        <Link href={localePath(lang, "/login")} className="underline">
          {t.register.login}
        </Link>
      </p>
    </form>
  );
}
