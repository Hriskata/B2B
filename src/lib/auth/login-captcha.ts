import "server-only";
import { isLimited, LIMITS } from "../rate-limit";

// True when the failed sign-ins of this address or this IP are enough to ask
// for the captcha (A-45). Failures are counted for every address, registered
// or not, so the answer does not tell whether an account exists. Once sign-in
// is locked no captcha is asked: the answer is "too many attempts".
export async function loginNeedsCaptcha(
  scope: "user" | "admin",
  email: string,
  ip: string,
): Promise<boolean> {
  const accountKey = `login:${scope}:${email}`;
  const ipKey = `login:ip:${ip}`;
  if (
    (await isLimited(accountKey, LIMITS.loginFailuresPerAccount.limit)) ||
    (await isLimited(ipKey, LIMITS.loginFailuresPerIp.limit))
  ) {
    return false;
  }
  return (
    (await isLimited(accountKey, LIMITS.loginCaptchaPerAccount.limit)) ||
    (await isLimited(ipKey, LIMITS.loginCaptchaPerIp.limit))
  );
}
