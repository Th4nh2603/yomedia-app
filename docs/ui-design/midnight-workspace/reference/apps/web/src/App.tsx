import { RedirectToSignIn, Show, SignIn } from "@clerk/react";
import Workspace from "./Workspace";
import { useState } from "react";
import { readLoginAnimationPreference } from "./preferences";
import { LoginAnimation } from "./components/LoginAnimation";

const signInUrl = import.meta.env.VITE_CLERK_SIGN_IN_URL ?? "/sign-in";

const SignInPage = () => {
  const [loginAnimation] = useState(readLoginAnimationPreference);
  return (
  <main className="signin-layout">
    <section className="signin-story" aria-label="Workspace welcome">
      <a className="signin-brand" href="/" aria-label="Workspace home">
        <span className="brand-mark" aria-hidden="true">w<span>・</span></span>
        <span>workspace</span>
      </a>
      <div className="signin-story-content">
        <LoginAnimation enabled={loginAnimation} />
      </div>
      <p className="signin-story-footer">Less friction. More possibility.</p>
    </section>
    <section className="signin-panel" aria-label="Sign in to your workspace">
      <div className="signin-form-wrap">
        <div className="signin-intro">
          <span className="signin-wave" aria-hidden="true">↗</span>
          <p className="signin-kicker">LET’S PICK UP WHERE YOU LEFT OFF</p>
          <h2>Welcome back.</h2>
          <p>Sign in and make yourself at home.</p>
        </div>
        <SignIn path={signInUrl} appearance={{
          variables: {
            borderRadius: "0.8rem",
            fontFamily: '"IBM Plex Sans", system-ui, sans-serif',
          },
          elements: {
            rootBox: "signin-clerk-root",
            cardBox: "signin-clerk-card-box",
            card: "signin-clerk-card",
            header: "signin-clerk-header",
            formButtonPrimary: "signin-primary",
            socialButtonsBlockButton: "signin-social",
            formFieldInput: "signin-input",
            footer: "signin-clerk-footer",
          },
        }} />
        <p className="signin-security"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="3" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /><path d="M12 14v3" /></svg> A secure space for your next big thing.</p>
      </div>
      <p className="signin-panel-footer">Your ideas belong here.</p>
    </section>
  </main>
);
};


export default function App() {
  const path = window.location.pathname;
  if (path === signInUrl || path.startsWith(`${signInUrl}/`)) return <SignInPage />;
  return <main><Show when="signed-out"><RedirectToSignIn /></Show><Show when="signed-in"><Workspace page={path === "/reports" || path === "/reports/" ? "reports" : path === "/settings" || path === "/settings/" ? "settings" : "dashboard"} /></Show></main>;
}
