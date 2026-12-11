import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { api } from "../../api/axios";
import "./Upload.css";

const FILE_TYPES = [
  { field: "imageFile", resultKey: "imageResult", label: "이미지 파일" },
  { field: "dataFile", resultKey: "dataResult", label: "데이터 파일" },
];
const UPLOAD_TIMEOUT_MS = 120_000;

function UploadResults({ results }) {
  const hasIssues = results.some(({ result }) => !result?.savedRows || result.errors.length);
  const hasSavedRows = results.some(({ result }) => result?.savedRows > 0);
  const title = !hasIssues
    ? "업로드가 완료됐습니다."
    : hasSavedRows
      ? "일부 항목을 저장했습니다. 처리 결과를 확인해 주세요."
      : "저장된 항목이 없습니다. 처리 결과를 확인해 주세요.";

  return (
    <div className={hasIssues ? "upload-feedback warning" : "upload-feedback success"}>
      <strong>{title}</strong>
      {results.map(({ field, label, fileName, result }) => (
        <div className="upload-result" key={field}>
          <p>{label} · {fileName}</p>
          {result ? (
            <>
              <p>전체 {result.totalRows}행 · 저장 {result.savedRows}행 · 오류 {result.errors.length}행</p>
              {result.errors.length > 0 && (
                <details>
                  <summary>오류 행 보기</summary>
                  <ul>
                    {result.errors.map(({ rowNo, message }, index) => (
                      <li key={index}>{rowNo}행 · {message}</li>
                    ))}
                  </ul>
                </details>
              )}
            </>
          ) : (
            <p>빈 파일이라 처리하지 않았습니다.</p>
          )}
        </div>
      ))}
    </div>
  );
}

function Upload({ onClose }) {
  const [files, setFiles] = useState({});
  const [feedback, setFeedback] = useState(null);
  const submitting = useRef(false);
  const isBusy = feedback?.kind === "uploading" || feedback?.kind === "processing";
  const selected = FILE_TYPES.filter(({ field }) => files[field]);

  function selectFile(field, file) {
    if (!file || submitting.current) return;
    setFiles((previous) => ({ ...previous, [field]: file }));
    setFeedback(null);
  }

  function close() {
    if (!submitting.current) onClose();
  }

  async function uploadFile() {
    if (submitting.current || selected.length === 0) return;
    submitting.current = true;

    const form = new FormData();
    for (const { field } of selected) {
      form.append(field, files[field]);
    }
    setFeedback({ kind: "uploading" });

    try {
      const { data } = await api.post("/upload", form, {
        timeout: UPLOAD_TIMEOUT_MS,
        onUploadProgress: ({ loaded, total }) => {
          if (total > 0 && loaded >= total) {
            setFeedback((current) => current?.kind === "uploading" ? { kind: "processing" } : current);
          }
        },
      });
      const results = selected.map(({ field, resultKey, label }) => ({
        field,
        label,
        fileName: files[field].name,
        result: data.data[resultKey],
      }));
      setFiles({});
      setFeedback({ kind: "result", results });
    } catch (error) {
      const detail = error.response?.data?.detail;
      let message = "업로드 결과를 확인하지 못했습니다. 저장 여부를 확인한 뒤 다시 시도해 주세요.";
      if (typeof detail === "string") {
        message = detail;
      } else if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
        message = "서버 응답이 지연되고 있습니다. 저장 여부를 확인한 뒤 다시 시도해 주세요.";
      }
      setFeedback({ kind: "error", message, mayBePartiallySaved: selected.length > 1 });
    } finally {
      submitting.current = false;
    }
  }

  return createPortal(
    <div className="upload-overlay" onClick={(event) => {
      if (event.target === event.currentTarget) close();
    }}>
      <section className="upload-desc" role="dialog" aria-modal="true" aria-labelledby="upload-title">
        <h2 id="upload-title">데이터 업로드</h2>
        <p>시스템 규격의 엑셀, CSV 파일을 올립니다.</p>
        {FILE_TYPES.map(({ field, label }) => (
          <div className="upload-content" key={field}>
            <label
              className="file-upload"
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                selectFile(field, event.dataTransfer.files[0]);
              }}
            >
              <strong>{label}을 끌어다 놓거나 눌러서 고르세요</strong>
              <p>엑셀, CSV 시스템 규격 양식</p>
              <input
                className="upload-file-input"
                type="file"
                accept=".csv,.xlsx"
                aria-label={label}
                disabled={isBusy}
                onChange={(event) => {
                  selectFile(field, event.target.files[0]);
                  event.target.value = "";
                }}
              />
            </label>
          </div>
        ))}
        {selected.map(({ field, label }) => (
          <div className="selected-file" key={field}>
            <p className="file-type">
              {files[field].name.match(/\.([^.]+)$/)?.[1]?.toUpperCase() ?? "파일"}
            </p>
            <p className="file-name">{files[field].name}</p>
            <p>{label}</p>
          </div>
        ))}
        <div role="status" aria-live="polite">
          {isBusy && (
            <div className="upload-feedback">
              <strong>
                {feedback.kind === "processing"
                  ? "파일을 확인하고 데이터를 저장하는 중입니다…"
                  : "파일을 업로드하는 중입니다…"}
              </strong>
            </div>
          )}
          {feedback?.kind === "result" && <UploadResults results={feedback.results} />}
          {feedback?.kind === "error" && (
            <div className="upload-feedback error">
              <strong>{feedback.message}</strong>
              {feedback.mayBePartiallySaved && <p>여러 파일 중 먼저 처리된 파일은 이미 저장됐을 수 있습니다.</p>}
            </div>
          )}
        </div>
        <div className="upload-actions">
          <button id="cancel" type="button" onClick={close} disabled={isBusy}>닫기</button>
          <button id="upload" type="button" onClick={uploadFile} disabled={isBusy || selected.length === 0}>
            {feedback?.kind === "processing" ? "처리 중…" : isBusy ? "업로드 중…" : "업로드"}
          </button>
        </div>
      </section>
    </div>,
    document.body,
  );
}

export default Upload;
