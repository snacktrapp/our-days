function pickParam(
  params: URLSearchParams,
  ...names: string[]
): string | undefined {
  for (const name of names) {
    const value = params.get(name);
    if (value) return value;
  }
  return undefined;
}

function fieldString(error: unknown, key: "message" | "code" | "error_code") {
  if (!error || typeof error !== "object") return "";
  const value = (error as Record<string, unknown>)[key];
  return typeof value === "string" ? value : "";
}

function fieldStatus(error: unknown) {
  if (!error || typeof error !== "object") return undefined;
  const status = (error as { status?: unknown }).status;
  return typeof status === "number" ? status : undefined;
}

const SIGNUP_DENIED_MESSAGE =
  /signups?\s+not\s+allowed(?:\s+for\s+this\s+instance)?/iu;

function textLooksLikeSignupDisabled(...parts: Array<string | undefined>) {
  const joined = parts.filter(Boolean).join(" ");
  return joined ? SIGNUP_DENIED_MESSAGE.test(joined) : false;
}

export function signupsNotAllowedFromSearchParams(params: URLSearchParams) {
  const errorCode = pickParam(params, "error_code")?.toLowerCase();
  const description = pickParam(params, "error_description");
  const error = pickParam(params, "error")?.toLowerCase();

  if (errorCode === "signup_disabled") return true;
  if (textLooksLikeSignupDisabled(description, error, errorCode)) return true;
  if (
    error === "access_denied" &&
    (errorCode === "signup_disabled" ||
      textLooksLikeSignupDisabled(description))
  ) {
    return true;
  }

  return false;
}

export function isSignupsNotAllowedAuthError(error: unknown) {
  if (!error) return false;
  if (fieldStatus(error) === 422) return true;

  const code = fieldString(error, "code").toLowerCase();
  const errorCode = fieldString(error, "error_code").toLowerCase();
  const message = fieldString(error, "message");

  if (code === "signup_disabled" || errorCode === "signup_disabled") {
    return true;
  }

  if (textLooksLikeSignupDisabled(message)) return true;

  if (code === "access_denied" || errorCode === "access_denied") {
    return textLooksLikeSignupDisabled(message);
  }

  return false;
}
