import { GARDEN_FORMS, type GardenFormId } from "../lib/gardenForms";

type Props = {
  formId: GardenFormId;
  onPick: (id: GardenFormId) => void;
  onClose?: () => void;
};

export default function FormPicker({ formId, onPick, onClose }: Props) {
  return (
    <section className="form-picker" aria-label="정원 형태">
      <div className="props-head">
        <h3>정원 형태 스탬프</h3>
        {onClose && <button type="button" className="x" aria-label="닫기" onClick={onClose}>✕</button>}
      </div>
      <p className="hint">고른 뒤 지도에서 중심을 탭하면 들어가요. 치수·높이·깊이는 예시이며, 파이어핏은 안전거리 보증 도구가 아닙니다.</p>
      <div className="form-options" role="group">
        {GARDEN_FORMS.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={formId === f.id}
            title={f.tip}
            onClick={() => onPick(f.id)}
          >
            <b>{f.name}</b>
            {f.exampleOnly && <small className="aka">예시 치수·개략</small>}
            {f.aka && <small className="aka">{f.aka}</small>}
            <span className="hint">{f.tip}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
