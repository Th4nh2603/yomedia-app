import { SignIn, UserButton } from "@clerk/react";
import { Link } from "react-router";
import { useAuthModel } from "../model/useAuthModel";

export function SignInPage({ signInUrl, redirectTo }: { signInUrl: string; redirectTo: string }) {
  return <main><SignIn routing="path" path={signInUrl} forceRedirectUrl={redirectTo} signUpForceRedirectUrl={redirectTo} /></main>;
}

export function AuthView() {
  const { isLoaded, isSignedIn, userId, apiUserId, error, checking, verifyApiSession } = useAuthModel();
  if (!isLoaded || !isSignedIn) return null;
  return <section><UserButton /><Link to="/uploads">Upload files</Link><h1>Authenticated workspace</h1><p>Signed in to Clerk as {userId}.</p><button type="button" onClick={() => void verifyApiSession()} disabled={checking}>{checking ? "Checking API…" : "Verify API session"}</button>{apiUserId && <p>API verified user: {apiUserId}</p>}{error && <p role="alert">{error}</p>}</section>;
};
