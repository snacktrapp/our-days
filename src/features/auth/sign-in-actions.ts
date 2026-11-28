"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  localJournalIsEnabled,
  resolvedSiteOrigin,
} from "../../../config/our-days-environment";
import { acceptPendingInvitationForSession } from "@/lib/auth/accept-pending-invitation.server";
import { createOurDaysServerClient } from "@/lib/supabase/server";
import { isExpectedMutationOrigin } from "@/lib/auth/same-origin";

const SIMPLE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;
const OTP = /^\d{6}$/u;

const invitedEmailLinkMessage =
  "If this is the email you were invited with, a link is on its way. Not seeing it? Try the exact address your invite went to.";

export type SignInActionState = Readonly<{
  status: "idle" | "invalid" | "sent" | "denied" | "no-access" | "unavailable";
  message?: string;
  email?: string;
}>;

async function hasExpectedOrigin() {
  const requestHeaders = await headers();
  return isExpectedMutationOrigin(
    requestHeaders.get("origin"),
    resolvedSiteOrigin(),
  );
}

function normalizedEmail(formData: FormData) {
  const value = formData.get("email");
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export async function requestSignInLink(
  _previousState: SignInActionState,
  formData: FormData,
): Promise<SignInActionState> {
  const email = normalizedEmail(formData);
  if (!SIMPLE_EMAIL.test(email) || email.length > 254) {
    return { status: "invalid", message: "Enter a complete email address." };
  }
  if (!(await hasExpectedOrigin())) {
    return { status: "denied", message: "Sign-in is unavailable right now." };
  }

  if (localJournalIsEnabled()) {
    const { createLocalJournalSession } =
      await import("@/lib/local-journal/auth");
    const session = await createLocalJournalSession(email);
    if (session) redirect("/family");
    return {
      status: "sent",
      email,
      message: invitedEmailLinkMessage,
    };
  }

  try {
    const supabase = await createOurDaysServerClient();
    await supabase.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: false,
        emailRedirectTo: new URL(
          "/auth/callback",
          resolvedSiteOrigin(),
        ).toString(),
      },
    });
  } catch {
    // The response stays deliberately identical for unknown addresses,
    // provider failures, and rate limits so the form is not an account oracle.
  }

  return {
    status: "sent",
    email,
    message: invitedEmailLinkMessage,
  };
}

export async function verifySignInCode(
  _previousState: SignInActionState,
  formData: FormData,
): Promise<SignInActionState> {
  const email = normalizedEmail(formData);
  const rawCode = formData.get("code");
  const code = typeof rawCode === "string" ? rawCode.trim() : "";

  if (!SIMPLE_EMAIL.test(email) || !OTP.test(code)) {
    return { status: "invalid", message: "Enter the six-digit code." };
  }
  if (!(await hasExpectedOrigin())) {
    return { status: "denied", message: "Sign-in is unavailable right now." };
  }

  try {
    const supabase = await createOurDaysServerClient();
    const { error } = await supabase.auth.verifyOtp({
      email,
      token: code,
      type: "email",
    });
    if (error) {
      return {
        status: "denied",
        email,
        message:
          "That code is not available. Request a new code and try again.",
      };
    }

    const { data, error: membershipError } = await supabase
      .from("circle_memberships")
      .select("circle_id")
      .limit(2);
    if (membershipError) {
      await supabase.auth.signOut({ scope: "local" });
      return {
        status: "unavailable",
        email,
        message: "Our Days is temporarily unavailable. Please try again.",
      };
    }

    // Existing members can also be invited to another circle.
    const accepted = await acceptPendingInvitationForSession(supabase);
    if ((!data || data.length === 0) && !accepted) {
      return {
        status: "no-access",
        email,
        message: "This account does not have access to a circle.",
      };
    }
  } catch {
    return {
      status: "unavailable",
      email,
      message: "Our Days is temporarily unavailable. Please try again.",
    };
  }

  redirect("/family");
}

export async function signInWithPassword(
  _previousState: SignInActionState,
  formData: FormData,
): Promise<SignInActionState> {
  const email = normalizedEmail(formData);
  const rawPassword = formData.get("password");
  const password = typeof rawPassword === "string" ? rawPassword : "";

  if (!SIMPLE_EMAIL.test(email) || email.length > 254 || password.length < 1) {
    return { status: "invalid", message: "Enter your email and password." };
  }
  if (!(await hasExpectedOrigin())) {
    return { status: "denied", message: "Sign-in is unavailable right now." };
  }
  if (localJournalIsEnabled()) {
    return {
      status: "unavailable",
      message: "Sign-in is unavailable right now.",
    };
  }

  try {
    const supabase = await createOurDaysServerClient();
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) {
      return {
        status: "denied",
        email,
        message: "That email or password is not valid.",
      };
    }

    const { data, error: membershipError } = await supabase
      .from("circle_memberships")
      .select("circle_id")
      .limit(2);
    if (membershipError) {
      await supabase.auth.signOut({ scope: "local" });
      return {
        status: "unavailable",
        email,
        message: "Our Days is temporarily unavailable. Please try again.",
      };
    }

    const accepted = await acceptPendingInvitationForSession(supabase);
    if ((!data || data.length === 0) && !accepted) {
      return {
        status: "no-access",
        email,
        message: "This account does not have access to a circle.",
      };
    }
  } catch {
    return {
      status: "unavailable",
      email,
      message: "Our Days is temporarily unavailable. Please try again.",
    };
  }

  redirect("/family");
}
