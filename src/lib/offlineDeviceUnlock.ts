export type StudySpaceOfflineApp = "student" | "monitor";

type OfflineDeviceUnlockRecord = {
  version: 1;
  appId: StudySpaceOfflineApp;
  userId: string;
  credentialId: string;
  publicKeySpki: string;
  rpId: string;
  origin: string;
  algorithm: -7;
  createdAt: string;
};

function storageKey(appId: StudySpaceOfflineApp, userId: string): string {
  return \`studyspace:\${appId}:offline-device-unlock:v1:\${encodeURIComponent(userId)}\`;
}

function bytesToBase64Url(value: Uint8Array): string {
  let binary = "";
  for (let index = 0; index < value.length; index += 1) binary += String.fromCharCode(value[index]);
  return btoa(binary).replace(/\\+/g, "-").replace(/\\//g, "_").replace(/=+$/g, "");
}

function base64UrlToBytes(value: string): Uint8Array {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function sameBytes(left: Uint8Array, right: Uint8Array): boolean {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) difference |= left[index] ^ right[index];
  return difference === 0;
}

function readDerLength(bytes: Uint8Array, offset: number): { length: number; next: number } {
  const first = bytes[offset];
  if (first === undefined) throw new Error("The device returned an invalid unlock signature.");
  if ((first & 0x80) === 0) return { length: first, next: offset + 1 };
  const count = first & 0x7f;
  if (count < 1 || count > 2 || offset + count >= bytes.length) {
    throw new Error("The device returned an invalid unlock signature.");
  }
  let length = 0;
  for (let index = 0; index < count; index += 1) length = (length << 8) | bytes[offset + 1 + index];
  return { length, next: offset + count + 1 };
}

function derEcdsaToP1363(value: Uint8Array): Uint8Array {
  let offset = 0;
  if (value[offset++] !== 0x30) throw new Error("The device returned an unsupported unlock signature.");
  const sequence = readDerLength(value, offset);
  offset = sequence.next;
  if (offset + sequence.length > value.length || value[offset++] !== 0x02) {
    throw new Error("The device returned an invalid unlock signature.");
  }
  const rLength = readDerLength(value, offset);
  offset = rLength.next;
  let r = value.slice(offset, offset + rLength.length);
  offset += rLength.length;
  if (value[offset++] !== 0x02) throw new Error("The device returned an invalid unlock signature.");
  const sLength = readDerLength(value, offset);
  offset = sLength.next;
  let s = value.slice(offset, offset + sLength.length);
  while (r.length > 32 && r[0] === 0) r = r.slice(1);
  while (s.length > 32 && s[0] === 0) s = s.slice(1);
  if (r.length > 32 || s.length > 32) throw new Error("The device returned an invalid unlock signature.");
  const signature = new Uint8Array(64);
  signature.set(r, 32 - r.length);
  signature.set(s, 64 - s.length);
  return signature;
}

function assertWebAuthnAvailable(): void {
  if (!window.isSecureContext || !window.PublicKeyCredential || !navigator.credentials) {
    throw new Error("This browser cannot use the device's secure screen lock. Open Study Space in a current browser over HTTPS.");
  }
  if (!crypto?.subtle || !crypto.getRandomValues) {
    throw new Error("Secure device verification is unavailable in this browser.");
  }
}

export function readOfflineDeviceUnlock(
  appId: StudySpaceOfflineApp,
  userId: string,
): OfflineDeviceUnlockRecord | null {
  if (!userId) return null;
  try {
    const raw = localStorage.getItem(storageKey(appId, userId));
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<OfflineDeviceUnlockRecord>;
    if (
      value.version !== 1 ||
      value.appId !== appId ||
      value.userId !== userId ||
      typeof value.credentialId !== "string" ||
      typeof value.publicKeySpki !== "string" ||
      typeof value.rpId !== "string" ||
      typeof value.origin !== "string" ||
      value.algorithm !== -7 ||
      !Number.isFinite(Date.parse(String(value.createdAt)))
    ) return null;
    return value as OfflineDeviceUnlockRecord;
  } catch {
    return null;
  }
}

export async function hasPlatformDeviceUnlock(): Promise<boolean> {
  if (!window.isSecureContext || !window.PublicKeyCredential) return false;
  const check = PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable;
  if (typeof check !== "function") return false;
  try {
    return await check.call(PublicKeyCredential);
  } catch {
    return false;
  }
}

/**
 * Register a local platform credential while the account is online and verified.
 * Only the public key is stored by the app. The device keeps its private key and
 * presents its own PIN, password, fingerprint or face verification UI.
 */
export async function registerOfflineDeviceUnlock(
  appId: StudySpaceOfflineApp,
  userId: string,
  displayName: string,
): Promise<OfflineDeviceUnlockRecord> {
  if (!userId) throw new Error("Sign in and verify this account before setting up offline device unlock.");
  if (!navigator.onLine) throw new Error("Connect to the internet before registering this device's offline screen lock.");
  assertWebAuthnAvailable();
  if (!(await hasPlatformDeviceUnlock())) {
    throw new Error("This device or browser does not offer a supported built-in screen lock. Use a current browser with a device PIN, password, fingerprint or face unlock enabled.");
  }

  const challenge = crypto.getRandomValues(new Uint8Array(32));
  const userDigest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(\`studyspace:\${appId}:\${userId}\`),
  );
  const userHandle = new Uint8Array(userDigest);
  const credential = await navigator.credentials.create({
    publicKey: {
      challenge,
      rp: { id: location.hostname, name: "Study Space" },
      user: {
        id: userHandle,
        name: \`\${appId}-\${userId.slice(0, 8)}\`,
        displayName: displayName.trim().slice(0, 64) || "Study Space user",
      },
      pubKeyCredParams: [{ type: "public-key", alg: -7 }],
      timeout: 60_000,
      authenticatorSelection: {
        authenticatorAttachment: "platform",
        residentKey: "discouraged",
        userVerification: "required",
      },
      attestation: "none",
    },
  });

  if (!(credential instanceof PublicKeyCredential)) {
    throw new Error("The device did not complete screen-lock registration.");
  }

  const response = credential.response as AuthenticatorAttestationResponse & {
    getPublicKey?: () => ArrayBuffer | null;
    getPublicKeyAlgorithm?: () => number;
    getAuthenticatorData?: () => ArrayBuffer;
  };
  const publicKey = response.getPublicKey?.();
  const algorithm = response.getPublicKeyAlgorithm?.();
  if (!publicKey || algorithm !== -7) {
    throw new Error("This device's authenticator did not provide a supported secure key. Try a current browser or another device.");
  }
  const authenticatorData = response.getAuthenticatorData?.();
  if (authenticatorData) {
    const data = new Uint8Array(authenticatorData);
    if (data.length < 37 || (data[32] & 0x04) === 0) {
      throw new Error("The device did not confirm local user verification. Check that its screen lock is enabled and try again.");
    }
  }

  const record: OfflineDeviceUnlockRecord = {
    version: 1,
    appId,
    userId,
    credentialId: bytesToBase64Url(new Uint8Array(credential.rawId)),
    publicKeySpki: bytesToBase64Url(new Uint8Array(publicKey)),
    rpId: location.hostname,
    origin: location.origin,
    algorithm: -7,
    createdAt: new Date().toISOString(),
  };
  localStorage.setItem(storageKey(appId, userId), JSON.stringify(record));
  window.dispatchEvent(new CustomEvent("studyspace:offline-device-unlock-updated", { detail: { appId, userId } }));
  return record;
}

/** Ask the OS platform authenticator to verify the user and validate its signature locally. */
export async function verifyOfflineDeviceUnlock(
  appId: StudySpaceOfflineApp,
  userId: string,
): Promise<void> {
  const record = readOfflineDeviceUnlock(appId, userId);
  if (!record) throw new Error("Offline device unlock has not been set up for this account on this device.");
  assertWebAuthnAvailable();

  const challenge = crypto.getRandomValues(new Uint8Array(32));
  const credential = await navigator.credentials.get({
    publicKey: {
      challenge,
      rpId: record.rpId,
      allowCredentials: [{
        type: "public-key",
        id: base64UrlToBytes(record.credentialId),
        transports: ["internal"],
      }],
      userVerification: "required",
      timeout: 60_000,
    },
  });

  if (!(credential instanceof PublicKeyCredential) || credential.id !== record.credentialId) {
    throw new Error("The device did not return the registered screen-lock credential.");
  }

  const response = credential.response as AuthenticatorAssertionResponse;
  const clientData = JSON.parse(new TextDecoder().decode(response.clientDataJSON)) as {
    type?: string; challenge?: string; origin?: string; crossOrigin?: boolean;
  };
  if (
    clientData.type !== "webauthn.get" ||
    clientData.challenge !== bytesToBase64Url(challenge) ||
    clientData.origin !== record.origin ||
    clientData.crossOrigin === true
  ) {
    throw new Error("The device verification response did not match this Study Space app.");
  }

  const authenticatorData = new Uint8Array(response.authenticatorData);
  if (authenticatorData.length < 37) throw new Error("The device returned incomplete verification data.");
  const rpHash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(record.rpId)));
  if (!sameBytes(authenticatorData.slice(0, 32), rpHash)) {
    throw new Error("The device verification belongs to a different app address.");
  }
  const flags = authenticatorData[32];
  if ((flags & 0x01) === 0 || (flags & 0x04) === 0) {
    throw new Error("Unlock was not confirmed by the device's screen-lock verification.");
  }

  const clientDataHash = new Uint8Array(await crypto.subtle.digest("SHA-256", response.clientDataJSON));
  const signedData = new Uint8Array(authenticatorData.length + clientDataHash.length);
  signedData.set(authenticatorData);
  signedData.set(clientDataHash, authenticatorData.length);
  const publicKey = await crypto.subtle.importKey(
    "spki",
    base64UrlToBytes(record.publicKeySpki),
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["verify"],
  );
  const signature = derEcdsaToP1363(new Uint8Array(response.signature));
  const verified = await crypto.subtle.verify(
    { name: "ECDSA", hash: "SHA-256" },
    publicKey,
    signature,
    signedData,
  );
  if (!verified) throw new Error("The device could not prove possession of this account's registered screen-lock key.");
}
