import { PlusTreeLogo, APP_TITLE } from "./BrandLogo";

type Props = { zoom: number; lon: number; lat: number; areaM2?: number; mock: boolean; mockReason?: "no-key" | "tile-error"; message?: string };
export default function StatusBar({ zoom, lon, lat, areaM2, mock, mockReason, message }: Props) {
  return (
    <footer className="statusbar">
      <span>면적: {areaM2 != null ? `${areaM2.toLocaleString("ko-KR")} ㎡` : "-"}</span>
      <span>줌 {zoom}</span>
      <span>중심 {lat.toFixed(5)}, {lon.toFixed(5)}</span>
      {message && <span className="msg">{message}</span>}
      <span className="credit">
        {mock
          ? (mockReason === "tile-error"
            ? "지도: Esri World Imagery · 브이월드 타일을 불러오지 못해 전환"
            : "지도: 목업(Esri World Imagery) · 브이월드 키 넣으면 브이월드(국토교통부)")
          : "지도: 브이월드(국토교통부)"}
        {" · "}
        <a href="https://www.plustree.net/" target="_blank" rel="noopener noreferrer" className="statusbar-plustree" title="더하기나무">
          <PlusTreeLogo height={14} /> {APP_TITLE} · 더하기나무
        </a>
      </span>
    </footer>
  );
}
