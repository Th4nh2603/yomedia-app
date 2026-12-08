import { Link } from "react-router";
import { SignIn } from "@clerk/react";
import { useState } from "react";
import { readLoginAnimationPreference } from "./preferences";
import { LoginAnimation } from "./components/LoginAnimation";
import { appStyles } from "./shared/styles/appStyles";

export function SignInPage({ signInUrl, redirectTo }: { signInUrl: string; redirectTo?: string }) {
  const [loginAnimation] = useState(readLoginAnimationPreference);
  return (
  <main className={appStyles.signinLayout}>
    <section className={appStyles.signinStory} aria-label="Workspace welcome">
      <Link className={appStyles.signinBrand} to="/" aria-label="Workspace home">
        <span className={appStyles.brandMark} aria-hidden="true">w<span>・</span></span>
        <span>workspace</span>
      </Link>
      <div className={appStyles.signinStoryContent}>
        <LoginAnimation enabled={loginAnimation} />
      </div>
      <p className={appStyles.signinStoryFooter}>Less friction. More possibility.</p>
    </section>
    <section className={appStyles.signinPanel} aria-label="Sign in to your workspace">
      <div className={appStyles.signinFormWrap}>
        <div className={appStyles.signinIntro}>
          <span className={appStyles.signinWave} aria-hidden="true">↗</span>
          <p className={appStyles.signinKicker}>LET’S PICK UP WHERE YOU LEFT OFF</p>
          <h2>Welcome back.</h2>
          <p>Sign in and make yourself at home.</p>
        </div>
        <SignIn routing="path" path={signInUrl} forceRedirectUrl={redirectTo} signUpForceRedirectUrl={redirectTo} appearance={{
          variables: {
            borderRadius: "0.8rem",
            fontFamily: '"IBM Plex Sans", system-ui, sans-serif',
          },
          elements: {
            rootBox: appStyles.signinClerkRoot,
            cardBox: appStyles.signinClerkCardBox,
            card: appStyles.signinClerkCard,
            header: appStyles.signinClerkHeader,
            formButtonPrimary: appStyles.signinPrimary,
            socialButtonsBlockButton: appStyles.signinSocial,
            formFieldInput: appStyles.signinInput,
            footer: appStyles.signinClerkFooter,
          },
        }} />
        <p className={appStyles.signinSecurity}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="3" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /><path d="M12 14v3" /></svg> A secure space for your next big thing.</p>
      </div>
      <p className={appStyles.signinPanelFooter}>Your ideas belong here.</p>
    </section>
  </main>
);
}
