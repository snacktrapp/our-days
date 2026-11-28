import { journalPersistenceIsConnected } from "../../../../config/our-days-environment";
import { NotRegisteredSignInAlert } from "@/features/auth/not-registered-sign-in-alert";
import { PrivateEntry } from "@/features/auth/private-entry";

type SignInPageProps = Readonly<{
  searchParams: Promise<{
    cleanup?: string;
    error?: string;
    link?: string;
    oauth?: string;
  }>;
}>;

const oauthIssues = [
  "unavailable",
  "invalid",
  "no-access",
  "no-email",
] as const;

export default async function SignInPage({ searchParams }: SignInPageProps) {
  const { cleanup, error, link, oauth } = await searchParams;
  return (
    <PrivateEntry
      connected={journalPersistenceIsConnected()}
      cleanupIncomplete={cleanup === "incomplete"}
      notRegisteredAlert={
        error === "not_registered" ? <NotRegisteredSignInAlert /> : undefined
      }
      linkIssue={
        link === "invalid" || link === "unavailable" ? link : undefined
      }
      oauthIssue={
        oauthIssues.includes(oauth as (typeof oauthIssues)[number])
          ? (oauth as (typeof oauthIssues)[number])
          : undefined
      }
    />
  );
}
