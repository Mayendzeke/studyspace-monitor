import { useEffect, useState, type ReactNode } from "react";
import { LockKeyhole, ShieldCheck, WifiOff } from "lucide-react";
import {
  hasPlatformDeviceUnlock,
  readOfflineDeviceUnlock,
  registerOfflineDeviceUnlock,
  verifyOfflineDeviceUnlock,
  type StudySpaceOfflineApp,
} from "../lib/offlineDeviceUnlock";
import "./offline-device-lock.css";

type Props = {
  appId: StudySpaceOfflineApp;
  userId: string | null;
  displayName?: string;
  theme?: "dark" | "light";
  children: ReactNode;
};

export function OfflineDeviceLockSetup({
  appId,
  userId,
  displayName = "Study Space user",
  theme = "dark",
}: Omit<Props, "children">) {
  const [online, setOnline] = useState(() => typeof navigator === "undefined" || navigator.onLine);
  const [available, setAvailable] = useState<boolean | null>(null);
  const [enabled, setEnabled] = useState(() => Boolean(userId && readOfflineDeviceUnlock(appId, userId)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    const updateCredential = () => setEnabled(Boolean(userId && readOfflineDeviceUnlock(appId, userId)));
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    window.addEventListener("studyspace:offline-device-unlock-updated", updateCredential);
    void hasPlatformDeviceUnlock().then(setAvailable);
    updateCredential();
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
      window.removeEventListener("studyspace:offline-device-unlock-updated", updateCredential);
    };
  }, [appId, userId]);

  const enable = async () => {
    if (!userId || busy) return;
    if (!navigator.onLine) {
      setError("Reconnect before setting up offline device unlock.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await registerOfflineDeviceUnlock(appId, userId, displayName);
      setEnabled(true);
      setNotice("Device unlock is enabled for this account on this device. Study Space will ask for the device's own screen lock when it opens offline.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Device unlock could not be enabled.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="offline-device-setup" data-theme={theme} aria-labelledby={appId + "-offline-device-title"}>
      <div className="offline-device-setup-mark"><LockKeyhole size={19}/></div>
      <div className="offline-device-setup-copy">
        <strong id={appId + "-offline-device-title"}>Offline screen lock</strong>
        <p>
          {enabled
            ? "Enabled on this device. Offline access will ask the device to verify you with its configured unlock method."
            : !online
              ? "Reconnect first, then enable the device screen lock here before using the app offline."
              : "Use the screen lock already set on this phone or computer. Study Space never sees or stores your device password, PIN, pattern or biometric."}
        </p>
        {available === false && !enabled && <small>This browser has not reported a supported built-in device authenticator.</small>}
        {error && <span className="offline-device-error" role="alert">{error}</span>}
        {notice && <span className="offline-device-notice" role="status">{notice}</span>}
      </div>
      <div className="offline-device-setup-action">
        {enabled
          ? <span className="offline-device-enabled"><ShieldCheck size={15}/> Enabled</span>
          : <button type="button" className="secondary-button" onClick={() => void enable()} disabled={!online || !userId || busy || available === false}>
              <LockKeyhole size={15}/>{busy ? "Setting up…" : "Enable device unlock"}
            </button>}
      </div>
    </section>
  );
}

export default function OfflineDeviceLock({
  appId,
  userId,
  displayName = "Study Space user",
  theme = "dark",
  children,
}: Props) {
  const [offline, setOffline] = useState(() => typeof navigator !== "undefined" && !navigator.onLine);
  const [locked, setLocked] = useState(() => typeof navigator !== "undefined" && !navigator.onLine);
  const [credentialReady, setCredentialReady] = useState(() => Boolean(userId && readOfflineDeviceUnlock(appId, userId)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const refreshCredential = (event?: Event) => {
      if (event instanceof CustomEvent) {
        const detail = event.detail as { appId?: string; userId?: string } | undefined;
        if (detail && (detail.appId !== appId || detail.userId !== userId)) return;
      }
      setCredentialReady(Boolean(userId && readOfflineDeviceUnlock(appId, userId)));
    };
    const handleOffline = () => { setOffline(true); setLocked(true); setError(""); };
    const handleOnline = () => {
      setOffline(false);
      if (!credentialReady) setLocked(false);
    };
    const handleVisibility = () => {
      if (!navigator.onLine && document.visibilityState === "hidden") {
        setLocked(true);
        setError("");
      }
    };
    const handlePageHide = () => {
      if (!navigator.onLine) {
        setLocked(true);
        setError("");
      }
    };
    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    window.addEventListener("pagehide", handlePageHide);
    window.addEventListener("studyspace:offline-device-unlock-updated", refreshCredential);
    document.addEventListener("visibilitychange", handleVisibility);
    refreshCredential();
    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("pagehide", handlePageHide);
      window.removeEventListener("studyspace:offline-device-unlock-updated", refreshCredential);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [appId, userId, credentialReady]);

  useEffect(() => {
    setCredentialReady(Boolean(userId && readOfflineDeviceUnlock(appId, userId)));
    if (!navigator.onLine) setLocked(true);
  }, [appId, userId]);

  const unlock = async () => {
    if (!userId || !credentialReady || busy) return;
    setBusy(true);
    setError("");
    try {
      await verifyOfflineDeviceUnlock(appId, userId);
      setLocked(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The device could not verify your identity.");
    } finally {
      setBusy(false);
    }
  };

  if (!locked) return <>{children}</>;

  const missingIdentity = !userId;
  return (
    <main className="offline-device-lock" data-theme={theme} role="dialog" aria-modal="true" aria-labelledby="offline-device-lock-title">
      <section className="offline-device-lock-card">
        <div className="offline-device-lock-brand">
          <img src={import.meta.env.BASE_URL + "favicon.svg"} alt="Study Space"/>
          <span>STUDY SPACE</span>
        </div>
        <div className="offline-device-lock-icon">{offline ? <WifiOff size={25}/> : <LockKeyhole size={25}/>}</div>
        <span className="offline-device-lock-eyebrow">{appId === "student" ? "STUDENT WORKSPACE" : "MONITOR WORKSPACE"}</span>
        {displayName.trim() && <span className="offline-device-lock-account">{displayName.trim()}</span>}
        <h1 id="offline-device-lock-title">
          {missingIdentity ? "Offline access is not verified" : credentialReady ? "Unlock your Study Space" : "Set up offline device unlock"}
        </h1>
        <p>
          {missingIdentity
            ? "This device has no verified account identity for offline access. Reconnect and sign in again."
            : credentialReady
              ? "Study Space is locked while disconnected. Use the screen-unlock method configured on this phone or computer. Your device verifies you locally; Study Space never receives your password, PIN, pattern or biometric."
              : "Offline access has not been protected on this device yet. Reconnect, sign in and enable Offline screen lock in Settings before disconnecting."}
        </p>
        {error && <div className="offline-device-error" role="alert">{error}</div>}
        {credentialReady && <button type="button" className="primary-button offline-device-unlock-button" onClick={() => void unlock()} disabled={busy || !userId}>
          <LockKeyhole size={17}/>{busy ? "Checking device…" : "Unlock with device screen lock"}
        </button>}
        {!credentialReady && <div className="offline-device-lock-help"><ShieldCheck size={16}/><span>For security, the lock can only be registered while you are online and signed in. If this is your first offline visit, reconnect once to enable it.</span></div>}
        <small className="offline-device-lock-footnote">The app stores a public verification key only. The private key and screen-lock secret stay with your device. Device unlock protects the app screen; it is not a substitute for encrypted device storage.</small>
      </section>
    </main>
  );
}
