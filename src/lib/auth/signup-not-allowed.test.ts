import { describe, expect, it } from "vitest";
import {
  isSignupsNotAllowedAuthError,
  signupsNotAllowedFromSearchParams,
} from "./signup-not-allowed";

describe("signup-not-allowed detection", () => {
  it("reads OAuth callback query params", () => {
    expect(
      signupsNotAllowedFromSearchParams(
        new URLSearchParams(
          "error=access_denied&error_code=signup_disabled&error_description=Signups+not+allowed",
        ),
      ),
    ).toBe(true);
    expect(
      signupsNotAllowedFromSearchParams(
        new URLSearchParams("error_code=signup_disabled"),
      ),
    ).toBe(true);
    expect(
      signupsNotAllowedFromSearchParams(
        new URLSearchParams(
          "error_description=signups+not+allowed+for+this+instance",
        ),
      ),
    ).toBe(true);
    expect(
      signupsNotAllowedFromSearchParams(new URLSearchParams("error=invalid")),
    ).toBe(false);
    expect(
      signupsNotAllowedFromSearchParams(
        new URLSearchParams("error=access_denied"),
      ),
    ).toBe(false);
  });

  it("classifies Supabase exchange errors", () => {
    expect(
      isSignupsNotAllowedAuthError({
        status: 422,
        message: "Signups not allowed",
      }),
    ).toBe(true);
    expect(
      isSignupsNotAllowedAuthError({
        code: "signup_disabled",
        message: "Signups not allowed for oauth",
      }),
    ).toBe(true);
    expect(
      isSignupsNotAllowedAuthError({ message: "Email link is invalid" }),
    ).toBe(false);
  });
});
