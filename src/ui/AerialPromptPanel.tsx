import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Copy, Download, Image as ImageIcon, RefreshCw, Type, X } from "lucide-react";
import type OlMap from "ol/Map";
import type { GardenFile } from "../types/garden";
import {
  buildAerialPrompt,
  copyClipboardItems,
  copyTextToClipboard,
  detectClipboardSupport,
  type AerialViewAngle,
  type AerialViewStyle,
} from "../lib/aerialPrompt";
import { buildDrawingPngBlob, exportFilename } from "../lib/exportDrawing";

type Props = {
  file: GardenFile;
  open: boolean;
  onClose: () => void;
  getMap: () => OlMap | null;
  hiddenKinds: string[];
};

type CopyState = "idle" | "busy" | "ok" | "fail";

export default function AerialPromptPanel({ file, open, onClose, getMap, hiddenKinds }: Props) {
  const titleId = useId();
  const taRef = useRef<HTMLTextAreaElement>(null);
  const [angle, setAngle] = useState<AerialViewAngle>("45deg");
  const [style, setStyle] = useState<AerialViewStyle>("realistic");
  const [draft, setDraft] = useState("");
  const [copyState, setCopyState] = useState<CopyState>("idle");
  const [copyHint, setCopyHint] = useState<string | null>(null);
  const support = useMemo(() => detectClipboardSupport(), []);

  const generated = useMemo(
    () => buildAerialPrompt(file, { viewAngle: angle, style }),
    [file, angle, style],
  );

  useEffect(() => {
    if (!open) return;
    setDraft(generated.prompt);
    setCopyState("idle");
    setCopyHint(null);
  }, [open, generated.prompt]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  function selectTextFallback() {
    const el = taRef.current;
    if (el) {
      el.focus();
      el.select();
    }
  }

  async function preparePng(): Promise<{ blob: Blob; note?: string } | { error: string }> {
    const map = getMap();
    if (!map) return { error: "지도가 아직 준비되지 않았어요." };
    try {
      const r = await buildDrawingPngBlob(map, file, hiddenKinds, { preferWhiteBoard: true });
      return { blob: r.blob, note: r.note };
    } catch (e) {
      return { error: (e as Error).message || "도면 PNG 생성 실패" };
    }
  }

  async function onCopyBoth() {
    setCopyState("busy");
    setCopyHint("도면 PNG 준비 중… (클릭 직후 브라우저가 권한을 유지합니다)");
    // Start PNG promise immediately inside click handler for user-activation
    const pngPromise = preparePng();
    const pngOrErr = await pngPromise;
    if ("error" in pngOrErr) {
      setCopyState("fail");
      setCopyHint(`도면을 만들지 못했어요: ${pngOrErr.error}. 「텍스트만 복사」를 쓰거나 아래 텍스트를 직접 선택하세요.`);
      selectTextFallback();
      return;
    }
    const res = await copyClipboardItems({ text: draft, png: pngOrErr.blob });
    if (res.ok) {
      setCopyState("ok");
      const note = pngOrErr.note ? ` (${pngOrErr.note})` : "";
      setCopyHint(
        `프롬프트+도면 PNG를 클립보드에 넣었어요${note}. 외부 AI에 붙여넣은 뒤 입력창에 도면 썸네일이 실제로 붙었는지 꼭 확인하세요(클립보드에 두 형식이 있어도 받는 쪽은 하나만 받을 수 있어요). 이미지만 붙었으면 「텍스트만」을, 텍스트만 붙었으면 「도면 PNG 저장」으로 이미지를 따로 첨부하세요. 이미지 단독 복사는 이전 텍스트를 덮어쓸 수 있습니다.`,
      );
      return;
    }
    // fallback: text only
    const t = await copyTextToClipboard(draft);
    if (t.ok) {
      setCopyState("ok");
      setCopyHint(
        `이 브라우저는 텍스트+이미지를 한 번에 넣지 못해요(${res.error}). 텍스트만 복사했어요. 「도면 PNG 저장」으로 이미지를 따로 첨부하세요.`,
      );
      return;
    }
    setCopyState("fail");
    setCopyHint(`복사 실패: ${res.error}. 텍스트를 직접 선택·복사하고, 도면은 「도면 PNG 저장」을 쓰세요.`);
    selectTextFallback();
  }

  async function onCopyTextOnly() {
    setCopyState("busy");
    setCopyHint(null);
    const res = await copyTextToClipboard(draft);
    if (res.ok) {
      setCopyState("ok");
      setCopyHint("텍스트만 복사했어요. 도면 이미지는 포함되지 않으니 「도면 PNG 저장」으로 파일을 꼭 첨부하세요. 이미지 없이 붙이면 전혀 다른 정원이 나올 수 있어요.");
      return;
    }
    setCopyState("fail");
    setCopyHint("자동 복사가 막혔어요. 아래 텍스트를 직접 선택해 복사하세요.");
    selectTextFallback();
  }

  async function onCopyImageOnly() {
    setCopyState("busy");
    setCopyHint("도면 PNG 준비 중…");
    const pngOrErr = await preparePng();
    if ("error" in pngOrErr) {
      setCopyState("fail");
      setCopyHint(`도면을 만들지 못했어요: ${pngOrErr.error}`);
      return;
    }
    const res = await copyClipboardItems({ png: pngOrErr.blob });
    if (res.ok) {
      setCopyState("ok");
      setCopyHint(
        "도면 PNG만 복사했어요. 이 동작은 클립보드의 기존 텍스트를 덮어쓸 수 있어요. 프롬프트가 필요하면 「텍스트만 복사」를 다시 하세요.",
      );
      return;
    }
    setCopyState("fail");
    setCopyHint(`이미지 클립보드 미지원 또는 거부(${res.error}). 「도면 PNG 저장」을 쓰세요.`);
  }

  async function onSavePng() {
    setCopyState("busy");
    setCopyHint("도면 PNG 저장 준비 중…");
    const pngOrErr = await preparePng();
    if ("error" in pngOrErr) {
      setCopyState("fail");
      setCopyHint(`저장 실패: ${pngOrErr.error}`);
      return;
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(pngOrErr.blob);
    a.download = exportFilename(file.meta.name, "png");
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    setCopyState("ok");
    setCopyHint("도면 PNG를 이 기기에 저장했어요. 외부 AI에 파일로 첨부할 수 있어요. (서버·드라이브 업로드 없음)");
  }

  function onRegenerate() {
    setDraft(generated.prompt);
    setCopyState("idle");
    setCopyHint(null);
  }

  const busy = copyState === "busy";

  return (
    <div className="aerial-prompt-panel no-print" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <div className="aerial-prompt-head">
        <h3 id={titleId}>조감도 프롬프트</h3>
        <button type="button" className="x" aria-label="조감도 프롬프트 닫기" onClick={onClose}>
          <X size={18} />
        </button>
      </div>
      <p className="aerial-prompt-lead">
        설계 데이터와 문장 틀로만 만듭니다(외부 AI·API 호출 없음). 복사해 외부 이미지 생성 AI에 직접 붙여넣으세요.
        <b>도면 PNG 첨부가 전제</b>입니다(「가능하면」이 아님). 기본 「프롬프트+도면 복사」로 텍스트+이미지를 함께 넣되,
        받는 AI·앱이 한 형식만 받을 수 있으니 붙여넣은 뒤 <b>입력창에 도면 썸네일이 실제로 붙었는지</b> 확인하세요.
        없으면 「도면 PNG 저장」으로 파일을 따로 첨부하세요. 정확한 설계 재현은 보장되지 않습니다.
      </p>
      {!support.richWrite && (
        <p className="aerial-prompt-warn" role="status">
          이 브라우저는 텍스트+이미지 동시 클립보드를 지원하지 않을 수 있어요. 「텍스트만 복사」+「도면 PNG 저장」을 쓰세요.
        </p>
      )}
      {!generated.ok && (
        <p className="aerial-prompt-warn" role="status">
          {generated.prompt}
        </p>
      )}
      <div className="aerial-prompt-opts">
        <label>
          시점
          <select
            value={angle}
            onChange={(e) => setAngle(e.target.value as AerialViewAngle)}
            aria-label="조감 시점"
            disabled={busy}
          >
            <option value="45deg">약 45° 조감</option>
            <option value="high-oblique">높은 사선</option>
          </select>
        </label>
        <label>
          스타일
          <select
            value={style}
            onChange={(e) => setStyle(e.target.value as AerialViewStyle)}
            aria-label="이미지 스타일"
            disabled={busy}
          >
            <option value="realistic">사실적</option>
            <option value="soft-illustration">부드러운 일러스트</option>
          </select>
        </label>
        <button type="button" className="btn" onClick={onRegenerate} disabled={busy} title="옵션·설계 기준으로 다시 만들기">
          <RefreshCw size={14} /> 다시 만들기
        </button>
      </div>
      <label className="aerial-prompt-ta-label" htmlFor="aerial-prompt-text">
        프롬프트 {generated.ok ? `(요소 ${generated.elementCount})` : ""}
      </label>
      <textarea
        id="aerial-prompt-text"
        ref={taRef}
        className="aerial-prompt-ta"
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          setCopyState("idle");
          setCopyHint(null);
        }}
        rows={12}
        spellCheck={false}
        aria-describedby="aerial-prompt-hint"
        disabled={busy}
      />
      <div className="aerial-prompt-actions">
        <button
          type="button"
          className="btn primary"
          onClick={onCopyBoth}
          disabled={busy || !draft.trim()}
          title="텍스트+도면 PNG를 한 클립보드 항목으로"
        >
          <Copy size={14} /> 프롬프트+도면 복사
        </button>
        <button type="button" className="btn" onClick={onCopyTextOnly} disabled={busy || !draft.trim()}>
          <Type size={14} /> 텍스트만
        </button>
        <button type="button" className="btn" onClick={onCopyImageOnly} disabled={busy}>
          <ImageIcon size={14} /> 도면만
        </button>
        <button type="button" className="btn" onClick={onSavePng} disabled={busy}>
          <Download size={14} /> 도면 PNG 저장
        </button>
        <button type="button" className="btn" onClick={onClose} disabled={busy}>닫기</button>
      </div>
      <p id="aerial-prompt-hint" className={`aerial-prompt-hint ${copyState === "ok" ? "ok" : copyState === "fail" ? "fail" : ""}`} role="status" aria-live="polite">
        {copyHint ?? "도면 PNG 첨부가 전제입니다. 주소·좌표는 기본 프롬프트에 넣지 않습니다. 이미지 단독 복사는 기존 클립보드 텍스트를 덮어쓸 수 있어요."}
      </p>
    </div>
  );
}
