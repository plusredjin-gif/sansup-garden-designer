/** Google Identity Services 토큰 클라이언트 (브라우저만). 액세스 토큰은 메모리만 — storage에 넣지 않음. */
import { useSyncExternalStore } from "react";

export const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID ?? "").trim();
export const SCOPES = "openid email profile https://www.googleapis.com/auth/drive.file";
export const hasGoogleClient = () => GOOGLE_CLIENT_ID.length > 0;

export type GoogleUser = { email: string; name?: string; picture?: string };
export type Session = { token: string; expiresAt: number; user: GoogleUser };
export type AuthState = { session: Session | null; needsReconnect: boolean; lastEmail?: string };

type TokenResponse = { access_token?: string; expires_in?: number | string; error?: string; error_description?: string };
type TokenClient = { requestAccessToken: (o?: { prompt?: string; login_hint?: string }) => void; callback: (r: TokenResponse) => void };
type GoogleNS = { accounts: { oauth2: {
  initTokenClient: (c: { client_id: string; scope: string; callback: (r: TokenResponse) => void; error_callback?: (e: { type: string; message?: string }) => void }) => TokenClient;
  revoke: (token: string, done?: () => void) => void;
} } };
const g = () => (window as unknown as { google?: GoogleNS }).google;

/** localStorage에는 다시 연결 안내용 이메일만. 토큰·세션 JSON은 저장하지 않음. */
const LAST_KEY = "sanstree-last-user";
/** 예전 버전(sessionStorage에 토큰 저장) 흔적 제거 */
const LEGACY_SESSION_KEY = "sanstree-session";

function readLastEmail(): string | undefined {
  try {
    const v = localStorage.getItem(LAST_KEY);
    return v && typeof v === "string" && v.includes("@") ? v : undefined;
  } catch { return undefined; }
}

function wipeLegacySessionStorage() {
  try { sessionStorage.removeItem(LEGACY_SESSION_KEY); } catch { /* ignore */ }
}
wipeLegacySessionStorage();

const lastEmail0 = readLastEmail();
let state: AuthState = {
  session: null,
  needsReconnect: Boolean(lastEmail0),
  lastEmail: lastEmail0,
};
const subs = new Set<() => void>();
const invalidateSubs = new Set<() => void>();

/** 로그아웃·계정 변경 시 증가. 진행 중 Drive 저장이 이전 계정으로 쓰지 못하게 함. */
let authEpoch = 0;
export const getAuthEpoch = () => authEpoch;

function set(next: Partial<AuthState>) {
  state = { ...state, ...next };
  subs.forEach((f) => f());
}
export const getAuth = () => state;
export function useAuth(): AuthState {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state);
}

/** Drive 캐시·타이머 정리용. 토큰/이메일을 넘기지 않음. */
export function onAuthInvalidate(fn: () => void): () => void {
  invalidateSubs.add(fn);
  return () => { invalidateSubs.delete(fn); };
}
function notifyInvalidate() {
  authEpoch += 1;
  invalidateSubs.forEach((f) => { try { f(); } catch { /* ignore */ } });
}

let gisLoading: Promise<void> | null = null;
export function loadGis(): Promise<void> {
  if (g()?.accounts?.oauth2) return Promise.resolve();
  gisLoading ??= new Promise<void>((res, rej) => {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = () => res();
    s.onerror = () => { gisLoading = null; rej(new Error("구글 로그인 스크립트를 불러오지 못했어요")); };
    document.head.appendChild(s);
  });
  return gisLoading;
}

let client: TokenClient | null = null;
let pending: { res: (r: TokenResponse) => void; rej: (e: Error) => void } | null = null;

async function requestToken(prompt: "consent" | "" | "select_account", hint?: string): Promise<TokenResponse> {
  if (!hasGoogleClient()) throw new Error("NO_CLIENT_ID");
  await loadGis();
  const ns = g();
  if (!ns) throw new Error("구글 로그인 준비 실패");
  client ??= ns.accounts.oauth2.initTokenClient({
    client_id: GOOGLE_CLIENT_ID,
    scope: SCOPES,
    callback: (r) => {
      const p = pending; pending = null;
      if (!p) return;
      if (r.error || !r.access_token) p.rej(new Error(r.error_description || r.error || "토큰 없음"));
      else p.res(r);
    },
    error_callback: (e) => {
      const p = pending; pending = null;
      p?.rej(new Error(e.message || e.type || "로그인 창이 닫혔어요"));
    },
  });
  return new Promise((res, rej) => {
    pending = { res, rej };
    client!.requestAccessToken({ prompt, login_hint: hint });
  });
}

async function fetchUser(token: string): Promise<GoogleUser> {
  const r = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", { headers: { Authorization: `Bearer ${token}` } });
  if (!r.ok) throw new Error(`사용자 정보 오류 ${r.status}`);
  const u = (await r.json()) as { email?: unknown; name?: unknown; picture?: unknown };
  if (typeof u.email !== "string" || !u.email.includes("@")) throw new Error("이메일을 받지 못했어요");
  return {
    email: u.email,
    name: typeof u.name === "string" ? u.name : undefined,
    picture: typeof u.picture === "string" && u.picture.startsWith("https://") ? u.picture : undefined,
  };
}

function store(r: TokenResponse, user: GoogleUser): Session {
  const prev = state.session?.user.email;
  if (prev && prev !== user.email) notifyInvalidate();
  const s: Session = {
    token: r.access_token!,
    expiresAt: Date.now() + Number(r.expires_in ?? 3600) * 1000,
    user,
  };
  // 액세스 토큰은 메모리만. localStorage에는 이메일만.
  try { localStorage.setItem(LAST_KEY, user.email); } catch { /* private mode */ }
  wipeLegacySessionStorage();
  set({ session: s, needsReconnect: false, lastEmail: user.email });
  return s;
}

/** 첫 로그인: 구글 동의 화면 → 작업화면. 계정 전환 시 이전 저장 무효화. */
export async function signIn(opts?: { switchAccount?: boolean }): Promise<Session> {
  const prompt = opts?.switchAccount ? "select_account" : (state.lastEmail ? "" : "consent");
  const r = await requestToken(prompt, opts?.switchAccount ? undefined : state.lastEmail);
  const user = await fetchUser(r.access_token!);
  if (state.session && state.session.user.email !== user.email) notifyInvalidate();
  return store(r, user);
}

let refreshing: Promise<string> | null = null;
export function getToken(force = false): Promise<string> {
  const s = state.session;
  if (s && !force && s.expiresAt - 60_000 > Date.now()) return Promise.resolve(s.token);
  if (!s) return Promise.reject(new Error("NOT_SIGNED_IN"));
  refreshing ??= requestToken("", s.user.email)
    .then((r) => store(r, s.user).token)
    .catch((e) => {
      set({ needsReconnect: true, session: null });
      notifyInvalidate();
      throw new Error(`RECONNECT: ${(e as Error).message}`);
    })
    .finally(() => { refreshing = null; });
  return refreshing;
}

export async function reconnect(): Promise<void> {
  const r = await requestToken("", state.session?.user.email ?? state.lastEmail);
  const user = state.session?.user ?? (await fetchUser(r.access_token!));
  store(r, user);
}

export function signOut() {
  const t = state.session?.token;
  if (t) {
    try { g()?.accounts.oauth2.revoke(t); } catch { /* 이미 만료 */ }
  }
  refreshing = null;
  pending = null;
  wipeLegacySessionStorage();
  notifyInvalidate();
  set({ session: null, needsReconnect: false });
}

/** 테스트/디버그: 메모리 세션만 만료(토큰을 storage에 쓰지 않음). 프로덕션 빌드에서도 호출 가능하나 UI에 노출하지 않음. */
export function expireSessionForTest() {
  if (!state.session) return;
  state = { ...state, session: { ...state.session, expiresAt: Date.now() - 1000 } };
  subs.forEach((f) => f());
}

if (typeof window !== "undefined" && (import.meta.env.MODE !== "production" || GOOGLE_CLIENT_ID.startsWith("test-"))) {
  (window as unknown as { __sanstreeAuth?: unknown }).__sanstreeAuth = {
    expireSessionForTest,
    getAuth,
    getAuthEpoch,
  };
}
