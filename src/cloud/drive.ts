/** 사용자 본인 구글 드라이브 '정원설계' 폴더에 저장 (drive.file: 이 앱이 만든 파일만). */
import { getAuth, getAuthEpoch, getToken, onAuthInvalidate } from "./googleAuth";

export const FOLDER_NAME = "정원설계";
const API = "https://www.googleapis.com/drive/v3";
const UP = "https://www.googleapis.com/upload/drive/v3";
export type DriveFile = { id: string; name: string; modifiedTime?: string; size?: string };

const DRIVE_ID_RE = /^[a-zA-Z0-9_-]{10,128}$/;
export function isDriveId(id: string): boolean { return DRIVE_ID_RE.test(id); }

let folderCache: { email: string; id: string } | null = null;
export function clearDriveCache() { folderCache = null; }
onAuthInvalidate(() => { folderCache = null; });

async function dfetch(url: string, init: RequestInit = {}, retry = true): Promise<Response> {
  const epoch = getAuthEpoch();
  const token = await getToken();
  if (epoch !== getAuthEpoch()) throw Object.assign(new Error("계정 전환으로 요청을 취소했어요"), { status: 499 });
  const r = await fetch(url, {
    ...init,
    headers: { ...(init.headers as Record<string, string> | undefined), Authorization: `Bearer ${token}` },
  });
  if (epoch !== getAuthEpoch()) throw Object.assign(new Error("계정 전환으로 요청을 취소했어요"), { status: 499 });
  if (r.status === 401 && retry) {
    await getToken(true);
    if (epoch !== getAuthEpoch()) throw Object.assign(new Error("계정 전환으로 요청을 취소했어요"), { status: 499 });
    return dfetch(url, init, false);
  }
  if (!r.ok) {
    let msg = `드라이브 오류 ${r.status}`;
    try {
      const j = (await r.json()) as { error?: { message?: string } };
      if (j.error?.message) msg += `: ${j.error.message}`;
    } catch { /* 본문 없음 */ }
    const e = new Error(msg) as Error & { status?: number };
    e.status = r.status;
    throw e;
  }
  return r;
}
const q = (s: string) => s.replace(/\\/g, "\\\\").replace(/'/g, "\\'");

export async function ensureFolder(email: string): Promise<string> {
  const cur = getAuth().session?.user.email;
  if (!cur || cur !== email) throw new Error("로그인 계정과 폴더 요청이 달라요");
  if (folderCache?.email === email) return folderCache.id;
  const query = `name='${q(FOLDER_NAME)}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
  const r = await dfetch(`${API}/files?${new URLSearchParams({ q: query, fields: "files(id,name)", spaces: "drive", pageSize: "1" })}`);
  if (getAuth().session?.user.email !== email) throw new Error("계정 전환으로 폴더 조회를 취소했어요");
  const found = ((await r.json()) as { files?: DriveFile[] }).files?.[0];
  const id = found?.id ?? ((await (await dfetch(`${API}/files?fields=id`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: FOLDER_NAME, mimeType: "application/vnd.google-apps.folder" }),
  })).json()) as { id: string }).id;
  if (!isDriveId(id)) throw new Error("드라이브 폴더 id가 올바르지 않아요");
  if (getAuth().session?.user.email !== email) throw new Error("계정 전환으로 폴더 캐시를 취소했어요");
  folderCache = { email, id };
  return id;
}

export async function listGardens(folderId: string): Promise<DriveFile[]> {
  if (!isDriveId(folderId)) throw new Error("폴더 id가 올바르지 않아요");
  const query = `'${q(folderId)}' in parents and trashed=false and name contains '.garden.json'`;
  const r = await dfetch(`${API}/files?${new URLSearchParams({ q: query, orderBy: "modifiedTime desc", pageSize: "20", fields: "files(id,name,modifiedTime,size)" })}`);
  const files = ((await r.json()) as { files?: DriveFile[] }).files ?? [];
  return files.filter((f) => typeof f.id === "string" && isDriveId(f.id) && typeof f.name === "string");
}

function multipart(meta: object, body: string | Blob, type: string): { body: Blob; type: string } {
  const b = `sanstree${Math.random().toString(36).slice(2)}`;
  return {
    type: `multipart/related; boundary=${b}`,
    body: new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: ${type}\r\n\r\n`, body, `\r\n--${b}--`]),
  };
}

/** .garden.json 만들기/덮어쓰기. 없어진 파일(404)이면 새로 만듦. 같은 내용 재시도 시 호출 측에서 busy/epoch로 중복 방지. */
export async function saveGarden(folderId: string, name: string, json: string, fileId?: string): Promise<DriveFile> {
  if (!isDriveId(folderId)) throw new Error("폴더 id가 올바르지 않아요");
  if (fileId && !isDriveId(fileId)) throw new Error("파일 id가 올바르지 않아요");
  const fields = "id,name,modifiedTime,size";
  if (fileId) {
    const m = multipart({ name }, json, "application/json");
    try {
      const r = await dfetch(`${UP}/files/${encodeURIComponent(fileId)}?uploadType=multipart&fields=${fields}`, { method: "PATCH", headers: { "Content-Type": m.type }, body: m.body });
      return (await r.json()) as DriveFile;
    } catch (e) { if ((e as { status?: number }).status !== 404) throw e; }
  }
  const m = multipart({ name, mimeType: "application/json", parents: [folderId] }, json, "application/json");
  const r = await dfetch(`${UP}/files?uploadType=multipart&fields=${fields}`, { method: "POST", headers: { "Content-Type": m.type }, body: m.body });
  return (await r.json()) as DriveFile;
}

export async function uploadBlob(folderId: string, name: string, blob: Blob): Promise<string> {
  if (!isDriveId(folderId)) throw new Error("폴더 id가 올바르지 않아요");
  const type = blob.type || "application/octet-stream";
  const init = await dfetch(`${UP}/files?uploadType=resumable&fields=id`, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": type, "X-Upload-Content-Length": String(blob.size) },
    body: JSON.stringify({ name, parents: [folderId], mimeType: type }),
  });
  const loc = init.headers.get("Location");
  if (!loc || !loc.startsWith("https://www.googleapis.com/")) throw new Error("드라이브 업로드 주소를 받지 못했어요");
  const r = await dfetch(loc, { method: "PUT", headers: { "Content-Type": type }, body: blob });
  const id = ((await r.json()) as { id: string }).id;
  if (!isDriveId(id)) throw new Error("업로드 id가 올바르지 않아요");
  return id;
}

export async function downloadText(id: string): Promise<string> {
  if (!isDriveId(id)) throw new Error("파일 id가 올바르지 않아요");
  return (await dfetch(`${API}/files/${encodeURIComponent(id)}?alt=media`)).text();
}
export async function downloadBlob(id: string): Promise<Blob> {
  if (!isDriveId(id)) throw new Error("파일 id가 올바르지 않아요");
  return (await dfetch(`${API}/files/${encodeURIComponent(id)}?alt=media`)).blob();
}
