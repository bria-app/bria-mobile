import { Platform } from "react-native";
import { File } from "expo-file-system";
import { keepSession, session } from "./session";

const BASE = process.env.EXPO_PUBLIC_API_URL ?? "https://bria-api-production.up.railway.app/api/v1";
const OFFLINE = "No hay internet. Lo que ya está en la lista sigue guardado.";
const TIMEOUT = 40_000;

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

interface Me {
  id: string;
  company_id: string;
  full_name: string;
  role: string;
}

let company = "";
let onSignedOut = () => {};
export const whenSignedOut = (then: () => void) => {
  onSignedOut = then;
};

async function send(path: string, init: RequestInit): Promise<Response> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), TIMEOUT);
  const access = session()?.access;
  try {
    return await fetch(BASE + path, { ...init, signal: stop.signal, headers: { ...init.headers, ...(access ? { Authorization: `Bearer ${access}` } : {}) } });
  } catch {
    throw new ApiError(OFFLINE, 0);
  } finally {
    clearTimeout(timer);
  }
}

/** One renewal at a time: the requests that fail together wait for the same one. */
let renewing: Promise<boolean> | null = null;
function renew(): Promise<boolean> {
  renewing ??= (async () => {
    const refresh = session()?.refresh;
    if (!refresh) return false;
    const res = await send("/auth/refresh-token", json("POST", { refresh_token: refresh }));
    if (res.status >= 500) throw new ApiError("bria no responde. Inténtalo en un momento.", res.status);
    if (!res.ok) return false;
    const next = (await res.json()) as { access_token: string; refresh_token: string };
    await keepSession({ access: next.access_token, refresh: next.refresh_token });
    return true;
  })().finally(() => {
    renewing = null;
  });
  return renewing;
}

const json = (method: string, body: unknown): RequestInit => ({ method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res = await send(path, init);
  if (res.status === 401 && session()) {
    if (await renew()) res = await send(path, init);
    if (res.status === 401) {
      await signOut();
      throw new ApiError("Tu sesión terminó. Vuelve a entrar.", 401);
    }
  }
  const body: unknown = await res.json().catch(() => null);
  if (res.ok) return body as T;
  const message = (body as { message?: unknown } | null)?.message;
  throw new ApiError(typeof message === "string" ? message : "No se pudo hacer. Inténtalo otra vez.", res.status);
}

export async function signIn(identifier: string, password: string): Promise<Me> {
  const got = await request<{ access_token: string; refresh_token: string }>("/auth/login", json("POST", { identifier, password }));
  await keepSession({ access: got.access_token, refresh: got.refresh_token });
  return me();
}

export async function me(): Promise<Me> {
  const user = await request<Me>("/auth/me");
  company = user.company_id;
  return user;
}

export async function signOut(): Promise<void> {
  await keepSession(null);
  onSignedOut();
}

const shop = (path: string) => `/companies/${company}${path}`;
export const api = {
  get: <T>(path: string) => request<T>(shop(path)),
  post: <T>(path: string, body: unknown = {}) => request<T>(shop(path), json("POST", body)),
  put: <T>(path: string, body: unknown) => request<T>(shop(path), json("PUT", body)),
  patch: <T>(path: string, body: unknown) => request<T>(shop(path), json("PATCH", body)),
  remove: (path: string) => request<null>(shop(path), { method: "DELETE" }),
  /** What was said (`uri` of the recording) or written. */
  say: async <T>(path: string, said: { uri?: string; text?: string }, extra: Record<string, string> = {}) => {
    const form = new FormData();
    if (said.uri) form.append("audio", await recording(said.uri), "voz.m4a");
    if (said.text) form.append("text", said.text);
    for (const [key, value] of Object.entries(extra)) form.append(key, value);
    return request<T>(shop(path), { method: "POST", body: form });
  },
};

/** Expo's fetch takes anything with its bytes. The type is given by hand: Android calls an .m4a «audio/mpeg». */
async function recording(uri: string): Promise<Blob> {
  if (Platform.OS === "web") return (await fetch(uri)).blob();
  const file = new File(uri);
  return { name: "voz.m4a", type: "audio/mp4", size: file.size, bytes: () => file.bytes() } as unknown as Blob;
}
