export type VerifiedMonitorOfflineIdentity = {
  version: 1;
  userId: string;
  role: "founder";
  mfaVerified: true;
  verifiedAt: string;
};

const KEY = "studyspace:monitor:verified-offline-identity:v1";

export function saveVerifiedMonitorOfflineIdentity(userId: string): void {
  if (!userId) throw new Error("A verified Monitor account is required before offline access can be enabled.");
  const value: VerifiedMonitorOfflineIdentity = {
    version: 1,
    userId,
    role: "founder",
    mfaVerified: true,
    verifiedAt: new Date().toISOString(),
  };
  localStorage.setItem(KEY, JSON.stringify(value));
}

export function readVerifiedMonitorOfflineIdentity(): VerifiedMonitorOfflineIdentity | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<VerifiedMonitorOfflineIdentity>;
    if (
      value.version !== 1 ||
      typeof value.userId !== "string" ||
      !value.userId ||
      value.role !== "founder" ||
      value.mfaVerified !== true ||
      typeof value.verifiedAt !== "string" ||
      !Number.isFinite(Date.parse(value.verifiedAt))
    ) return null;
    return value as VerifiedMonitorOfflineIdentity;
  } catch {
    return null;
  }
}

export function clearVerifiedMonitorOfflineIdentity(): void {
  try { localStorage.removeItem(KEY); } catch { /* Sign-out continues even if browser storage is unavailable. */ }
}
