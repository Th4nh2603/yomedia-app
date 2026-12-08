import { UserAvatar, useClerk, useUser } from "@clerk/react";
import { useState } from "react";
import { Button } from "../../components/ui/Button";
import { Card, CardHeader } from "../../components/ui/Card";
import { Alert } from "../../components/ui/Alert";
import { readLoginAnimationPreference, saveLoginAnimationPreference } from "../../preferences";
import { useTheme } from "../../ThemeProvider";
import type { Theme } from "../../preferences";
import { settingsStyles } from "./settingsStyles";
import { workspaceStyles } from "../../components/workspace/workspaceStyles";

export default function Settings() {
  const { user, isLoaded } = useUser();
  const { openUserProfile } = useClerk();
  const { theme, setTheme } = useTheme();
  const [animation, setAnimation] = useState(readLoginAnimationPreference);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  function changeTheme(nextTheme: Theme) {
    try {
      setTheme(nextTheme);
      setError("");
      setNotice(`${nextTheme === "dark" ? "Dark" : "Light"} mode enabled. Preference saved on this browser.`);
    } catch {
      setNotice("");
      setError("Your browser could not save this preference. Please allow site storage and try again.");
    }
  }

  function toggleAnimation() {
    try {
      const enabled = !animation;
      saveLoginAnimationPreference(enabled);
      setAnimation(enabled);
      setError("");
      setNotice(`Login animation ${enabled ? "enabled" : "disabled"}. Preference saved on this browser.`);
    } catch {
      setNotice("");
      setError("Your browser could not save this preference. Please allow site storage and try again.");
    }
  }

  if (!isLoaded) return <p role="status">Loading settings…</p>;
  if (!user) return null;

  return (
    <div className={settingsStyles.settingsPage}>
      <div className={workspaceStyles.wsPageHeading}>
        <div><h1>Settings</h1><p>Make your workspace feel a little more like you.</p></div>
        <span className={settingsStyles.settingsAccountLabel}><span /> Personal account</span>
      </div>
      <div className={settingsStyles.settingsLayout}>
        <nav className={settingsStyles.settingsNavigation} aria-label="Settings sections">
          <a href="#settings-profile">Profile <span>↗</span></a>
          <a href="#settings-security">Security <span>↗</span></a>
          <a href="#settings-preferences">Preferences <span>↗</span></a>
          <p>Your account. Your preferences.<br />All in one place.</p>
        </nav>
        <div className={settingsStyles.settingsSections}>
          <Card id="settings-profile">
            <CardHeader title="Personal profile" subtitle="Your identity across the workspace." action={<span className={settingsStyles.settingsChip}>Clerk account</span>} />
            <div className={settingsStyles.settingsProfileSummary}>
              <UserAvatar appearance={{ elements: { avatarBox: settingsStyles.settingsAvatar } }} />
              <div><h3>{user.fullName || user.username || "Your account"}</h3><p>{user.primaryEmailAddress?.emailAddress || "No primary email"}</p></div>
              <Button onClick={() => openUserProfile()}>Edit profile</Button>
            </div>
            <dl className={settingsStyles.settingsDetails}>
              <div><dt>First name</dt><dd>{user.firstName || "Not set"}</dd></div>
              <div><dt>Last name</dt><dd>{user.lastName || "Not set"}</dd></div>
              <div><dt>Email address</dt><dd>{user.primaryEmailAddress?.emailAddress || "Not set"}</dd></div>
              <div><dt>Email verification</dt><dd><span className={`${settingsStyles.settingsChip} ${user.primaryEmailAddress?.verification.status === "verified" ? "is-verified" : ""}`}>{user.primaryEmailAddress?.verification.status === "verified" ? "Verified" : "Not verified"}</span></dd></div>
            </dl>
            <p className={settingsStyles.settingsFootnote}>Profile changes are managed securely through your Clerk account.</p>
          </Card>
          <Card id="settings-security">
            <CardHeader title="Security" subtitle="Keep your account and your work protected." />
            <div className={settingsStyles.settingsRow}>
              <span className={settingsStyles.settingsFeatureIcon} aria-hidden="true">◇</span>
              <div><h3>Password & sign-in methods</h3><p>Manage your password and connected accounts in account settings.</p></div>
              <Button onClick={() => openUserProfile({ __experimental_startPath: "/security" })}>Manage security</Button>
            </div>
            <div className={settingsStyles.settingsRow}>
              <span className={settingsStyles.settingsFeatureIcon} aria-hidden="true">▣</span>
              <div><h3>Active sessions</h3><p>Review the devices signed in to your account and revoke sessions.</p></div>
              <Button onClick={() => openUserProfile({ __experimental_startPath: "/security" })}>View sessions</Button>
            </div>
          </Card>
          <Card id="settings-preferences">
            <CardHeader title="Preferences" subtitle="Small details that make your day better." />
            <div className={settingsStyles.settingsRow}>
              <span className={settingsStyles.settingsFeatureIcon} aria-hidden="true">◐</span>
              <div><h3 id="theme-label">Appearance</h3><p>Choose a look that feels right for you.</p></div>
              <div className={settingsStyles.settingsThemePicker} role="group" aria-labelledby="theme-label">
                <Button variant="ghost" aria-pressed={theme === "dark"} onClick={() => changeTheme("dark")}><span aria-hidden="true">☾</span> Dark</Button>
                <Button variant="ghost" aria-pressed={theme === "light"} onClick={() => changeTheme("light")}><span aria-hidden="true">☀</span> Light</Button>
              </div>
            </div>
            <div className={settingsStyles.settingsRow}>
              <span className={settingsStyles.settingsFeatureIcon} aria-hidden="true">☀</span>
              <div><h3 id="login-animation-label">Login animation</h3><p id="login-animation-description">Play the sparkling Christmas tree animation on the sign-in page. Turn off to show a still illustration.</p></div>
              <Button variant="ghost" className={`${settingsStyles.settingsSwitch} ${animation ? "is-on" : ""}`} role="switch" aria-checked={animation} aria-labelledby="login-animation-label" aria-describedby="login-animation-description" onClick={toggleAnimation}><span /></Button>
            </div>
            <Alert variant="warning" title="Motion preferences">Preferences are saved on this browser. Your system’s reduced-motion setting always takes priority over the animation toggle.</Alert>
            {notice && <Alert variant="info" title="Preferences saved" onClose={() => setNotice("")}>{notice}</Alert>}
            {error && <Alert variant="error" title="Unable to save preferences" onClose={() => setError("")}>{error}</Alert>}
          </Card>
          <p className={settingsStyles.settingsEndNote}>A space for good things. Built around you.</p>
        </div>
      </div>
    </div>
  );
}
