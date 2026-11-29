import { useCallback, useEffect, useRef, useState } from "react";
import type { GardenFile } from "../types/garden";
import { getAuth, getAuthEpoch, onAuthInvalidate, useAuth } from "./googleAuth";
import { clearDriveCache, ensureFolder, listGardens, saveGarden, uploadBlob, downloadText, downloadBlob, isDriveId, type DriveFile } from "./drive";
import { gardenFilename, parseGardenFile } from "../lib/storage";
import { loadPhotoBlob, savePhotoBlob } from "../lib/photoStore";

export type DriveStatus = { kind: "off" | "idle" | "saving" | "saved" | "error"; at?: Date; message?: string };
const AUTOSAVE_MS = 4000;

/** 로그인 상태면 드라이브에 디바운스 자동저장. 로컬 IndexedDB 자동저장은 그대로. */
export function useDriveSync(file: GardenFile, setFile: (fn: (f: GardenFile) => GardenFile) => void, loaded: boolean) {
  const { session, needsReconnect } = useAuth();
  const [status, setStatus] = useState<DriveStatus>({ kind: "off" });
  const lastSaved = useRef<string>("");
  const fileRef = useRef(file); fileRef.current = file;
  const busy = useRef(false);
  const emailRef = useRef<string | undefined>(session?.user.email);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => onAuthInvalidate(() => {
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
    busy.current = false;
    clearDriveCache();
    lastSaved.current = "";
    setStatus({ kind: "off" });
  }), []);

  useEffect(() => {
    const next = session?.user.email;
    if (emailRef.current && next && emailRef.current !== next) {
      clearDriveCache();
      lastSaved.current = "";
      busy.current = false;
    }
    emailRef.current = next;
    if (!next) setStatus({ kind: "off" });
  }, [session?.user.email]);

  const saveNow = useCallback(async (): Promise<DriveFile | null> => {
    const s = session;
    const f0 = fileRef.current;
    if (!s || !f0.meta.name.trim() || busy.current) return null;
    const epoch = getAuthEpoch();
    const email = s.user.email;
    busy.current = true;
    setStatus({ kind: "saving" });
    try {
      const folder = await ensureFolder(email);
      if (epoch !== getAuthEpoch() || getAuth().session?.user.email !== email) return null;
      let f = f0;
      if (f.photo && !f.photo.driveFileId) {
        const blob = await loadPhotoBlob(f.photo.id);
        if (blob) {
          if (epoch !== getAuthEpoch() || getAuth().session?.user.email !== email) return null;
          const pid = await uploadBlob(folder, `${f.photo.name}`, blob);
          if (epoch !== getAuthEpoch() || getAuth().session?.user.email !== email) return null;
          f = { ...f, photo: { ...f.photo, driveFileId: pid } };
          setFile((cur) => (cur.photo?.id === f.photo?.id ? { ...cur, photo: { ...cur.photo!, driveFileId: pid } } : cur));
        }
      }
      const { photoData: _d, ...clean } = f;
      const json = JSON.stringify(clean, null, 2);
      if (epoch !== getAuthEpoch() || getAuth().session?.user.email !== email) return null;
      const saved = await saveGarden(folder, gardenFilename(f), json, f.cloud?.driveFileId);
      if (epoch !== getAuthEpoch() || getAuth().session?.user.email !== email) return null;
      lastSaved.current = JSON.stringify({ ...clean, cloud: { driveFileId: saved.id } });
      if (saved.id !== f.cloud?.driveFileId) setFile((cur) => ({ ...cur, cloud: { ...cur.cloud, driveFileId: saved.id } }));
      setStatus({ kind: "saved", at: new Date() });
      return saved;
    } catch (e) {
      if (epoch !== getAuthEpoch()) return null;
      setStatus({ kind: "error", message: (e as Error).message });
      return null;
    } finally {
      busy.current = false;
    }
  }, [session, setFile]);

  useEffect(() => {
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
    if (!session) { setStatus({ kind: "off" }); return; }
    if (!loaded || needsReconnect || !file.meta.name.trim()) return;
    const { photoData: _d, ...clean } = file;
    if (JSON.stringify(clean) === lastSaved.current) return;
    timerRef.current = setTimeout(() => { timerRef.current = null; void saveNow(); }, AUTOSAVE_MS);
    return () => { if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; } };
  }, [file, session, loaded, needsReconnect, saveNow]);

  const list = useCallback(async () => {
    if (!session) return [];
    return listGardens(await ensureFolder(session.user.email));
  }, [session]);

  const open = useCallback(async (id: string): Promise<GardenFile> => {
    if (!isDriveId(id)) throw new Error("파일 id가 올바르지 않아요");
    const parsed = parseGardenFile(await downloadText(id));
    const { photoData, ...g } = parsed;
    if (g.photo) {
      const local = await loadPhotoBlob(g.photo.id);
      if (!local) {
        if (photoData) await savePhotoBlob(g.photo.id, await (await fetch(photoData)).blob());
        else if (g.photo.driveFileId && isDriveId(g.photo.driveFileId)) {
          await savePhotoBlob(g.photo.id, await downloadBlob(g.photo.driveFileId));
        }
      }
    }
    const out: GardenFile = { ...g, cloud: { ...g.cloud, driveFileId: id } };
    lastSaved.current = JSON.stringify(out);
    return out;
  }, []);

  return { session, needsReconnect, status, saveNow, list, open };
}
