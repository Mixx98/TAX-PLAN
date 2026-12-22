import { useEffect, useRef, useState } from "react";
import { FileUp, LoaderCircle, ShieldCheck } from "lucide-react";
export function FileDropzone({
  busy,
  onFile,
  onError,
}: {
  busy: boolean;
  onFile: (file?: File) => void;
  onError: (message: string) => void;
}) {
  const [dragging, setDragging] = useState(false);
  const depth = useRef(0);
  const picker = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const prevent = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes("Files")) e.preventDefault();
    };
    window.addEventListener("dragover", prevent);
    window.addEventListener("drop", prevent);
    return () => {
      window.removeEventListener("dragover", prevent);
      window.removeEventListener("drop", prevent);
    };
  }, []);
  return (
    <div
      className={`upload-zone${dragging && !busy ? " dragging" : ""}`}
      aria-busy={busy}
      onDragEnter={(e) => {
        e.preventDefault();
        if (!busy && e.dataTransfer.types.includes("Files")) {
          depth.current++;
          setDragging(true);
        }
      }}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = busy ? "none" : "copy";
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        depth.current = Math.max(0, depth.current - 1);
        if (!depth.current) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        depth.current = 0;
        setDragging(false);
        if (busy) return;
        const items = [...e.dataTransfer.items];
        if (items.some((item) => item.webkitGetAsEntry?.()?.isDirectory)) {
          onError("폴더 대신 파일 하나를 넣어 주세요.");
          return;
        }
        if (e.dataTransfer.files.length !== 1) {
          onError(
            "한 번에 파일 하나를 넣어 주세요. 반영 후 다른 자료를 추가할 수 있어요.",
          );
          return;
        }
        onFile(e.dataTransfer.files[0]);
      }}
    >
      <div className="upload-icon">
        {busy ? (
          <LoaderCircle className="spin" size={30} />
        ) : (
          <FileUp size={30} />
        )}
      </div>
      <h3>
        {busy
          ? "자료를 읽고 있어요"
          : dragging
            ? "여기에 파일을 놓아 주세요"
            : "파일을 끌어다 놓으세요"}
      </h3>
      <p>국세청 간소화 자료 · 회사 원천징수영수증</p>
      <button
        type="button"
        className="primary"
        disabled={busy}
        onClick={() => picker.current?.click()}
      >
        파일 선택
      </button>
      <input
        ref={picker}
        tabIndex={-1}
        className="sr-only"
        type="file"
        aria-label="자료 파일 선택"
        accept=".pdf,.csv,.xlsx,.xls,.json"
        disabled={busy}
        onChange={(e) => {
          onFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <small>PDF · Excel · CSV · JSON / 파일당 최대 10MB</small>
      <span className="upload-privacy">
        <ShieldCheck size={16} /> 파일은 내 기기에서만 읽어요
      </span>
      {busy && <span role="status">파일을 처리하고 있습니다…</span>}
    </div>
  );
}
