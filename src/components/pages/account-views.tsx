import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { forgotPasswordAction } from "@/app/(bg)/(auth)/forgot-password/actions";
import { ForgotPasswordForm } from "@/app/(bg)/(auth)/forgot-password/forgot-form";
import { LoginForm } from "@/app/(bg)/(auth)/login/login-form";
import { RegisterForm } from "@/app/(bg)/(auth)/register/register-form";
import { resetPasswordAction } from "@/app/(bg)/(auth)/reset-password/actions";
import { ResetPasswordForm } from "@/app/(bg)/(auth)/reset-password/reset-form";
import { VerifyEmailForm } from "@/app/(bg)/(auth)/verify-email/verify-form";
import { localePath, type Lang } from "@/i18n";
import { getFormText } from "@/i18n/forms";
import { isEmailTokenUsable } from "@/lib/auth/tokens";
import { getCaptchaSiteKey } from "@/lib/captcha";
import { countryOptions } from "@/lib/company-number";

// The sign-in, registration and password pages, once for both languages
// (/login and /en/login, and so on). The routes only set the metadata.

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const MAIN = "mx-auto w-full max-w-md flex-1 px-4 py-12";

export function LoginView({ lang, searchParams }: { lang: Lang; searchParams: SearchParams }) {
  const t = getFormText(lang);
  return (
    <main className={MAIN}>
      <h1 className="mb-6">{t.login.title}</h1>
      <Suspense>
        <LoginBody lang={lang} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function LoginBody({ lang, searchParams }: { lang: Lang; searchParams: SearchParams }) {
  const { notice } = await searchParams;
  const notices = getFormText(lang).login.notices;
  const text = typeof notice === "string" && Object.hasOwn(notices, notice) ? notices[notice] : undefined;
  return <LoginForm siteKey={getCaptchaSiteKey()} notice={text} lang={lang} />;
}

export function RegisterView({ lang }: { lang: Lang }) {
  return (
    <main className={MAIN}>
      <h1 className="mb-6">{getFormText(lang).register.title}</h1>
      <Suspense>
        <RegisterBody lang={lang} />
      </Suspense>
    </main>
  );
}

// Read at request time, so the captcha key comes from the runtime
// environment and is not baked into the build.
async function RegisterBody({ lang }: { lang: Lang }) {
  await connection();
  return <RegisterForm siteKey={getCaptchaSiteKey()} countries={countryOptions(lang)} lang={lang} />;
}

export function ForgotPasswordView({ lang }: { lang: Lang }) {
  return (
    <main className={MAIN}>
      <h1 className="mb-6">{getFormText(lang).forgot.title}</h1>
      <Suspense>
        <ForgotBody lang={lang} />
      </Suspense>
    </main>
  );
}

async function ForgotBody({ lang }: { lang: Lang }) {
  await connection();
  return (
    <ForgotPasswordForm
      action={forgotPasswordAction}
      siteKey={getCaptchaSiteKey()}
      backHref={localePath(lang, "/login")}
      lang={lang}
    />
  );
}

export function ResetPasswordView({ lang, searchParams }: { lang: Lang; searchParams: SearchParams }) {
  return (
    <main className={MAIN}>
      <h1 className="mb-6">{getFormText(lang).reset.title}</h1>
      <Suspense>
        <ResetBody lang={lang} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function ResetBody({ lang, searchParams }: { lang: Lang; searchParams: SearchParams }) {
  const t = getFormText(lang).reset;
  const { token } = await searchParams;
  const value = typeof token === "string" ? token : "";
  if (!(await isEmailTokenUsable(value, "reset_password", "user"))) {
    return (
      <p>
        {t.invalidLink}{" "}
        <Link href={localePath(lang, "/forgot-password")} className="underline">
          {t.requestNew}
        </Link>
        .
      </p>
    );
  }
  return <ResetPasswordForm action={resetPasswordAction} token={value} lang={lang} />;
}

export function VerifyEmailView({ lang, searchParams }: { lang: Lang; searchParams: SearchParams }) {
  return (
    <main className={MAIN}>
      <h1 className="mb-6">{getFormText(lang).verify.title}</h1>
      <Suspense>
        <VerifyBody lang={lang} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function VerifyBody({ lang, searchParams }: { lang: Lang; searchParams: SearchParams }) {
  const { token } = await searchParams;
  const value = typeof token === "string" ? token : "";
  if (!(await isEmailTokenUsable(value, "verify_email", "user"))) {
    return <p>{getFormText(lang).verify.invalid}</p>;
  }
  return <VerifyEmailForm token={value} lang={lang} />;
}

// Shown after the email link to a customer whose registration waits for
// manual review. DRAFT text, for the owner's approval.
export function PendingApprovalView({ lang }: { lang: Lang }) {
  const t = getFormText(lang).pending;
  return (
    <main className={MAIN}>
      <h1 className="mb-6">{t.title}</h1>
      <div className="flex flex-col gap-4">
        <p>{t.thanks}</p>
        <p className="text-secondary">{t.body}</p>
        <p>
          <Link href={localePath(lang, "/")} className="underline">
            {t.home}
          </Link>
        </p>
      </div>
    </main>
  );
}
