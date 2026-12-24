import { useEffect, useState } from "react";
import App from "./App";
import Landing from "./ui/Landing";
import { APP_TITLE } from "./ui/BrandLogo";

const OFFLINE = import.meta.env.VITE_OFFLINE === "1";

function currentPath(): string {
  if (OFFLINE) {
    const raw = location.hash.replace(/^#/, "");
    const p = raw || "/";
    return p.startsWith("/") ? p : `/${p}`;
  }
  return location.pathname;
}

/** '/' = 첫 화면, '/app' = 작업 화면 (라우터 라이브러리 없이 history API; 오프라인 빌드는 해시) */
export default function Root() {
  const [path, setPath] = useState(currentPath);
  useEffect(() => {
    const h = () => setPath(currentPath());
    if (OFFLINE) {
      addEventListener("hashchange", h);
      return () => removeEventListener("hashchange", h);
    }
    addEventListener("popstate", h);
    return () => removeEventListener("popstate", h);
  }, []);
  const go = (to: string) => {
    if (OFFLINE) {
      const next = to.startsWith("/") ? to : `/${to}`;
      if (location.hash !== `#${next}`) location.hash = next;
      setPath(next);
    } else {
      history.pushState(null, "", to);
      setPath(to);
    }
    scrollTo(0, 0);
  };
  useEffect(() => { if (!path.startsWith("/app")) document.title = `${APP_TITLE} — 퍼머컬처 숲정원 설계`; }, [path]);
  return (
    <>
      {OFFLINE && (
        <div
          role="status"
          style={{
            position: "sticky",
            top: 0,
            zIndex: 9999,
            padding: "6px 12px",
            fontSize: 13,
            lineHeight: 1.4,
            textAlign: "center",
            background: "#16351e",
            color: "#f4f7f0",
          }}
        >
          오프라인 패키지 · 설계·식물자료·이 브라우저 저장은 인터넷 없이 됩니다. 위성지도·토양·기후·구글 저장은 연결이 필요합니다.
        </div>
      )}
      {path.startsWith("/app") ? <App onHome={() => go("/")} /> : <Landing onEnter={() => go("/app")} />}
    </>
  );
}
