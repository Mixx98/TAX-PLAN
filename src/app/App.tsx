import { invalidateBenefitChecks } from "../domain/benefits";
import { BenefitWorkspace } from "../components/BenefitWorkspace";
import { ResultsPreparation } from "../components/ResultsPreparation";
import { amountTone, signedWon } from "../domain/format";
import { Dashboard } from "../components/Dashboard";
import { FileDropzone } from "../components/FileDropzone";
import { ImportReview } from "../components/ImportReview";
import { InputWizard } from "../components/InputWizard";
import {
  recognizeDocument,
  type DocumentRecognition,
} from "../adapters/recognize";
import { useEffect, useRef, useState } from "react";
import {
  FileInput,
  ArrowDownToLine,
  Calculator,
  ChevronRight,
  CircleHelp,
  FileText,
  LayoutDashboard,
  Menu,
  Moon,
  Settings,
  ShieldCheck,
  Sun,
  TrendingUp,
  X,
} from "lucide-react";
import {
  type Amounts,
  type BenefitChecks,
  type FieldKey,
  type TaxRecord,
  completion,
  demoRecord,
  emptyRecord,
  fields,
  value,
  won,
} from "../domain/model";
import { calculate } from "../domain/tax";
import { getRules } from "../rules";
import * as database from "../storage/db";
import {
  backup,
  csvReport,
  csvTemplate,
  download,
  excelReport,
  extractPdf,
  parseBackup,
  parseCsv,
  parseExcel,
} from "../adapters/files";
import { decryptBackup, encryptBackup } from "../adapters/crypto";

const navigation = [
  ["dashboard", "대시보드", LayoutDashboard],
  ["inputs", "자료 입력", FileText],
  ["imports", "자료 불러오기", FileInput],
  ["calculation", "결과 보기", Calculator],
  ["history", "연도별 비교", TrendingUp],
  ["reports", "리포트", ArrowDownToLine],
  ["settings", "설정", Settings],
] as const;
type Page = (typeof navigation)[number][0];
function getPage(): Page {
  const name = location.hash.slice(1);
  return navigation.some(([id]) => id === name) ? (name as Page) : "dashboard";
}
function Panel({
  title,
  children,
  action,
}: {
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <section className="panel">
      <div className="panel-title">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
function Metric({
  label,
  amount,
  hint,
}: {
  label: string;
  amount: number | null;
  hint: string;
}) {
  return (
    <div className="metric">
      <span>{label}</span>
      <strong className={amountTone(amount)}>{signedWon(amount)}</strong>
      <small>{hint}</small>
    </div>
  );
}
function Delta({ n }: { n: number | null }) {
  return (
    <span className={amountTone(n)}>
      {n === null
        ? "계산 대기"
        : `${n > 0 ? "환급" : n < 0 ? "추가납부" : "정산 차액"} ${signedWon(n)}`}
    </span>
  );
}

export function App() {
  const [records, setRecords] = useState<TaxRecord[]>([]);
  const [year, setYear] = useState(() => {
    try {
      const saved = Number(localStorage.getItem("tax-plan-year"));
      return Number.isInteger(saved) && saved >= 2020 && saved <= 2100
        ? saved
        : 2026;
    } catch {
      return 2026;
    }
  });
  const [ready, setReady] = useState(false);
  const [storageFailed, setStorageFailed] = useState(false);
  const [saveState, setSaveState] = useState("불러오는 중");
  const [message, setMessage] = useState("");
  const [page, setPage] = useState<Page>(getPage);
  const [editField, setEditField] = useState<FieldKey | undefined>();
  const [menu, setMenu] = useState(false);
  const [dark, setDark] = useState(false);
  const [demo, setDemo] = useState<TaxRecord | null>(null);
  const [pendingAmounts, setPendingAmounts] = useState<Partial<Amounts> | null>(
    null,
  );
  const [pendingRecords, setPendingRecords] = useState<TaxRecord[] | null>(
    null,
  );
  const [documentYearConfirmed, setDocumentYearConfirmed] = useState(false);
  const [recognition, setRecognition] = useState<DocumentRecognition | null>(
    null,
  );
  const [fileName, setFileName] = useState("");
  const importInFlight = useRef(false);
  const [busy, setBusy] = useState(false);
  const [password, setPassword] = useState("");
  const [deleteMode, setDeleteMode] = useState<"year" | "all" | null>(null);
  const [deletePhrase, setDeletePhrase] = useState("");
  const saveQueue = useRef(Promise.resolve());
  const revision = useRef(0);
  const current =
    demo ?? records.find((r) => r.year === year) ?? emptyRecord(year);
  const rules = getRules(year);
  const result = calculate(current.amounts, current.year);
  const progress = completion(current.amounts);
  const actual = current.amounts;

  useEffect(() => {
    try {
      localStorage.setItem("tax-plan-year", String(year));
    } catch {
      /* Year preference is optional. */
    }
  }, [year]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [page]);

  useEffect(() => {
    database
      .loadAll()
      .then(setRecords)
      .then(() => {
        setReady(true);
        setSaveState("기기 내 자동 저장");
      })
      .catch(() => {
        setReady(true);
        setStorageFailed(true);
        setSaveState("저장소 접근 실패");
        setMessage(
          "기기 저장소를 읽지 못했습니다. 기존 데이터 보호를 위해 자동 저장을 중지했습니다. 백업 후 설정에서 다시 불러오세요.",
        );
      });
  }, []);
  useEffect(() => {
    const handle = () => {
      setPage(getPage());
      if (getPage() !== "inputs") setEditField(undefined);
      setMenu(false);
      setMessage("");
    };
    window.addEventListener("hashchange", handle);
    return () => window.removeEventListener("hashchange", handle);
  }, []);
  useEffect(() => {
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);
  const navigate = (next: Page) => {
    if (next !== "inputs") setEditField(undefined);
    setMessage("");
    location.hash = next;
    setPage(next);
    setMenu(false);
  };
  const update = (change: (r: TaxRecord) => TaxRecord) => {
    const next = {
      ...change(structuredClone(current)),
      updatedAt: new Date().toISOString(),
    };
    if (demo) {
      setDemo(next);
      return;
    }
    if (!ready) return;
    setRecords((prev) => [...prev.filter((r) => r.year !== year), next]);
    if (storageFailed) {
      setSaveState("저장되지 않음");
      return;
    }
    const id = ++revision.current;
    setSaveState("저장 중");
    saveQueue.current = saveQueue.current
      .then(() => database.save(next))
      .then(() => {
        if (id === revision.current) setSaveState("기기 내 자동 저장");
      })
      .catch(() => {
        setStorageFailed(true);
        setSaveState("저장 실패 · 백업 필요");
        setMessage("저장에 실패했습니다. 설정에서 JSON 백업을 다운로드하세요.");
      });
  };
  const updateAmount = (key: FieldKey, money: Amounts[FieldKey]) =>
    update((r) => {
      r.amounts[key] = money;
      r.benefitChecks = invalidateBenefitChecks(r.benefitChecks, [key]);
      return r;
    });
  const updateChecks = (change: Partial<BenefitChecks>) =>
    update((r) => {
      r.benefitChecks = { ...r.benefitChecks, ...change };
      return r;
    });
  const onFile = async (file?: File) => {
    if (!file || importInFlight.current) return;
    importInFlight.current = true;
    setFileName(file.name);
    setMessage("");
    setBusy(true);
    setPendingAmounts(null);
    setPendingRecords(null);
    setRecognition(null);
    setDocumentYearConfirmed(false);
    try {
      if (file.size > 10 * 1024 * 1024)
        throw new Error("10MB 이하 파일만 지원합니다.");
      if (file.name.toLowerCase().endsWith(".pdf")) {
        const text = await extractPdf(file);
        const found = recognizeDocument(text);
        setRecognition(found);
        setPendingAmounts(
          Object.keys(found.amounts).length ? found.amounts : null,
        );
      } else if (/\.xlsx?$/i.test(file.name))
        setPendingAmounts(await parseExcel(await file.arrayBuffer()));
      else if (file.name.toLowerCase().endsWith(".csv"))
        setPendingAmounts(parseCsv(await file.text()));
      else if (file.name.toLowerCase().endsWith(".json")) {
        let text = await file.text();
        if (JSON.parse(text).format === "TAX-PLAN-ENCRYPTED")
          text = await decryptBackup(text, password);
        setPendingRecords(parseBackup(text));
      } else
        throw new Error(
          "지원 형식은 JSON, 템플릿 CSV·Excel, 텍스트 PDF입니다.",
        );
      setMessage("");
      window.scrollTo(0, 0);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "파일을 읽을 수 없습니다.");
    } finally {
      importInFlight.current = false;
      setBusy(false);
      setPassword("");
    }
  };
  const applyImport = async (reviewedAmounts = pendingAmounts) => {
    try {
      if (pendingRecords) {
        if (demo) throw new Error("체험 모드를 종료한 후 백업을 복원하세요.");
        await saveQueue.current;
        await database.restore(pendingRecords);
        const all = await database.loadAll();
        setRecords(all);
        setYear(pendingRecords[0]?.year ?? year);
        setStorageFailed(false);
        setSaveState("기기 내 자동 저장");
        setPendingRecords(null);
      } else if (reviewedAmounts) {
        if (recognition && !recognition.year && !documentYearConfirmed)
          throw new Error("문서 귀속연도를 먼저 확인해 주세요.");
        if (recognition?.year && recognition.year !== year)
          throw new Error(
            "문서 귀속연도와 선택 연도가 다릅니다. 상단 연도를 먼저 변경하고 파일을 다시 선택하세요.",
          );
        update((r) => {
          Object.assign(r.amounts, reviewedAmounts);
          r.benefitChecks = invalidateBenefitChecks(
            r.benefitChecks,
            Object.keys(reviewedAmounts) as FieldKey[],
          );
          return r;
        });
        setPendingAmounts(null);
      }
      setRecognition(null);
      navigate("inputs");
      setMessage("확인한 자료를 반영했습니다. 남은 항목을 차례로 확인하세요.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "복원 실패");
    }
  };
  const exportBackup = async () => {
    setBusy(true);
    try {
      const text = backup(demo ? [demo] : records);
      download(
        "tax-plan-backup.json",
        password ? await encryptBackup(text, password) : text,
      );
      setMessage(
        password
          ? "암호화 백업을 저장했습니다. 비밀번호는 보관하지 않습니다."
          : "백업을 저장했습니다. 파일에 입력 자료가 포함됩니다.",
      );
      setPassword("");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "백업 실패");
    } finally {
      setBusy(false);
    }
  };
  const switchYear = (n: number) => {
    setYear(n);
    setEditField(undefined);
    setDemo(null);
    setPendingAmounts(null);
    setPendingRecords(null);
    setRecognition(null);
  };

  return (
    <div className="app-shell">
      <a
        className="skip-link"
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("main")?.focus();
        }}
      >
        본문으로 건너뛰기
      </a>
      {menu && (
        <button
          className="scrim"
          aria-label="메뉴 닫기"
          onClick={() => setMenu(false)}
        />
      )}
      <aside className={menu ? "sidebar open" : "sidebar"}>
        <a className="brand" href="#dashboard">
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" />
          <div>
            TAX PLAN<small>나의 똑똑한 연말정산</small>
          </div>
        </a>
        <div className="nav-caption">내 연말정산</div>
        <nav aria-label="주 메뉴">
          {navigation.map(([id, label, Icon]) => (
            <a
              key={id}
              href={`#${id}`}
              className={id === page ? "nav-item active" : "nav-item"}
              aria-current={page === id ? "page" : undefined}
            >
              <Icon size={19} />
              {label}
            </a>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <ShieldCheck size={19} />
          <div>
            내 데이터는 내 기기에<small>로그인 없이, 외부 전송 없이</small>
          </div>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-button mobile-toggle"
              aria-label={menu ? "메뉴 닫기" : "메뉴 열기"}
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
            <span>차근차근, 나의 연말정산</span>
          </div>
          <div className="topbar-actions">
            <label className="year-select">
              <span className="sr-only">귀속연도</span>
              <select
                value={year}
                disabled={busy}
                onChange={(e) => switchYear(Number(e.target.value))}
              >
                {[...new Set([2026, 2025, 2024, ...records.map((r) => r.year)])]
                  .sort((a, b) => b - a)
                  .map((y) => (
                    <option key={y} value={y}>
                      {y}년 귀속
                    </option>
                  ))}
              </select>
            </label>
            <span className="save-status">
              <span className={storageFailed ? "dot error" : "dot"} />
              {demo ? "체험 모드 · 저장 안 함" : saveState}
            </span>
            <button
              className="icon-button"
              aria-label={dark ? "라이트 모드" : "다크 모드"}
              onClick={() => setDark(!dark)}
            >
              {dark ? <Sun size={20} /> : <Moon size={20} />}
            </button>
            <button
              className="avatar"
              aria-label="설정 열기"
              onClick={() => navigate("settings")}
            >
              나
            </button>
          </div>
        </header>
        <main id="main" tabIndex={-1} className={`page-${page}`}>
          <div className="page-heading">
            <div>
              <div className="eyebrow">{year}년 귀속 연말정산</div>
              <h1>{navigation.find(([id]) => id === page)?.[1]}</h1>
              <p>
                {
                  {
                    dashboard:
                      "어디서 시작할지 고민하지 마세요. 자료 준비부터 차근차근 안내할게요.",
                    inputs: "한 항목씩 확인하고, 모르는 금액은 건너뛰세요.",
                    imports: "파일을 넣고, 찾아낸 금액을 확인한 뒤 반영하세요.",
                    calculation:
                      "입력한 자료를 바탕으로 정산 차액을 확인하세요.",
                    history: "저장한 연도별 자료를 한눈에 비교하세요.",
                    reports: "확인한 자료를 보고서로 보관하세요.",
                    settings: "백업과 화면 설정, 내 자료를 관리하세요.",
                  }[page]
                }
              </p>
            </div>
          </div>
          {message && (
            <div className="toast" role="status">
              <span>{message}</span>
              <button
                className="icon-button"
                aria-label="안내 닫기"
                onClick={() => setMessage("")}
              >
                <X size={18} />
              </button>
            </div>
          )}
          {demo && (
            <div className="notice">
              <strong>가상 데이터 체험 중</strong> 실제 자료와 분리되어 있으며
              자동 저장되지 않습니다.
              <button
                onClick={() => {
                  setDemo(null);
                }}
              >
                체험 종료
              </button>
            </div>
          )}
          {!ready ? (
            <Panel title="자료를 불러오고 있어요">
              <p>기기 저장소를 확인 중입니다.</p>
            </Panel>
          ) : (
            <>
              {page === "dashboard" && (
                <Dashboard
                  amounts={actual}
                  year={year}
                  onStart={() => navigate("inputs")}
                  onImport={() => navigate("imports")}
                />
              )}
              {page === "inputs" && (
                <InputWizard
                  key={year + (demo ? "demo" : "real") + (editField ?? "")}
                  flowId={year + (demo ? "demo" : "real")}
                  initialField={editField}
                  amounts={actual}
                  onChange={updateAmount}
                  onImport={() => navigate("imports")}
                  onFinish={() => navigate("calculation")}
                />
              )}

              {page === "calculation" && (
                <>
                  <Panel title="입력한 영수증 기준 정산 차액">
                    <p>
                      환급 = 기납부세액 − 결정세액. 국세와 지방세를 각각
                      계산하며 한쪽이 미입력이면 합계를 표시하지 않습니다.
                    </p>
                    <div className="metrics compact">
                      <Metric
                        label="소득세"
                        amount={result.national}
                        hint="+ 파란색은 환급 · − 빨간색은 추가납부"
                      />
                      <Metric
                        label="지방소득세"
                        amount={result.local}
                        hint="국세에 임의 비율을 곱하지 않습니다."
                      />
                    </div>
                    <p className="muted">
                      표시 금액은 입력값의 단순 차액입니다. 영수증의 실제
                      차감징수세액은 원 단위 절사 등으로 다를 수 있으니 회사
                      영수증을 우선 확인하세요.
                    </p>
                    <div className="button-row">
                      <button
                        className="secondary"
                        onClick={() => navigate("inputs")}
                      >
                        입력 내용 확인·수정
                      </button>
                      <button
                        className="secondary"
                        onClick={() => navigate("imports")}
                      >
                        자료 추가로 불러오기
                      </button>
                    </div>
                    {(
                      [
                        "prepaidNational",
                        "prepaidLocal",
                        "assessedNational",
                        "assessedLocal",
                      ] as FieldKey[]
                    ).some((key) => actual[key].source === "skipped") && (
                      <p className="notice">
                        건너뛴 세액은 0원으로 반영했어요. 실제 영수증 금액을
                        확인하기 전에는 정산 결과가 달라질 수 있어요.
                      </p>
                    )}
                    <div
                      className={`calculation-total ${amountTone(result.total)}`}
                    >
                      <strong>
                        {result.total === null
                          ? "정산 결과"
                          : result.total > 0
                            ? "환급"
                            : result.total < 0
                              ? "추가 납부"
                              : "정산 차액"}
                      </strong>
                      <strong>
                        {result.total === null
                          ? "미입력"
                          : won(Math.abs(result.total))}
                      </strong>
                    </div>
                  </Panel>
                  <BenefitWorkspace
                    key={`benefits-${year}-${demo ? "demo" : "real"}`}
                    amounts={actual}
                    year={year}
                    checks={current.benefitChecks ?? {}}
                    onChecks={updateChecks}
                    onEdit={(key) => {
                      setEditField(key);
                      navigate("inputs");
                    }}
                    accounts={
                      <ResultsPreparation
                        mode="limits"
                        amounts={actual}
                        year={year}
                        checks={current.benefitChecks ?? {}}
                        onChecks={updateChecks}
                        onImport={() => navigate("imports")}
                        onEdit={(key) => {
                          setEditField(key);
                          navigate("inputs");
                        }}
                      />
                    }
                  />
                  <ResultsPreparation
                    mode="preparation"
                    amounts={actual}
                    year={year}
                    checks={current.benefitChecks ?? {}}
                    onChecks={updateChecks}
                    onImport={() => navigate("imports")}
                    onEdit={(key) => {
                      setEditField(key);
                      navigate("inputs");
                    }}
                  />
                  {result.earnedIncome !== null && (
                    <Panel title="근로소득금액 참고 계산">
                      <p className="notice">
                        총급여에 일반 근로소득공제를 적용한 참고값입니다. 위
                        정산 차액은 입력한 영수증 기준이며, 이 참고값으로 다시
                        산출한 세액이 아닙니다.
                      </p>
                      <DataRow
                        label="총급여"
                        text={won(value(actual.salary))}
                      />
                      <DataRow
                        label="근로소득공제 (참고)"
                        text={won(result.deduction)}
                      />
                      <DataRow
                        label="근로소득금액 (참고)"
                        text={won(result.earnedIncome)}
                      />
                      <details>
                        <summary>적용 범위와 공식 근거 확인</summary>
                        <p>
                          규칙: {result.version} · 확인일{" "}
                          {rules?.checkedAt ?? "미지원"}
                        </p>
                        {(rules?.sources ?? []).map((source) => (
                          <p key={source.url}>
                            <a
                              href={source.url}
                              target="_blank"
                              rel="noreferrer"
                            >
                              {source.title} ↗
                            </a>
                          </p>
                        ))}
                      </details>
                    </Panel>
                  )}
                </>
              )}

              {page === "imports" && (
                <div className="import-page">
                  {!pendingAmounts && !pendingRecords && !recognition && (
                    <Panel title="자료 파일을 넣어 주세요">
                      <FileDropzone
                        busy={busy}
                        onFile={(file) => void onFile(file)}
                        onError={setMessage}
                      />
                      <div className="import-options">
                        <details>
                          <summary>암호화 백업을 복원하나요?</summary>
                          <label>
                            백업 비밀번호
                            <input
                              type="password"
                              autoComplete="off"
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                            />
                          </label>
                        </details>
                        <button
                          className="secondary"
                          onClick={() =>
                            download(
                              "tax-plan-template.csv",
                              csvTemplate(),
                              "text/csv",
                            )
                          }
                        >
                          CSV 템플릿 다운로드
                        </button>
                      </div>
                      <p className="field-hint">
                        텍스트 PDF의 지원 항목을 인식해요. 스캔본·암호 PDF·일부
                        회사 서식은 직접 입력이 필요할 수 있어요. Excel·CSV는
                        템플릿을 사용해 주세요.
                      </p>
                    </Panel>
                  )}
                  {(pendingAmounts || pendingRecords || recognition) && (
                    <>
                      <div className="file-summary">
                        <div className="file-summary-info">
                          <FileText size={26} />
                          <div>
                            <strong>
                              {recognition?.kind ?? "가져온 자료"}
                            </strong>
                            <span>
                              {fileName}{" "}
                              {recognition?.year
                                ? `· ${recognition.year}년 귀속`
                                : ""}
                            </span>
                          </div>
                        </div>
                        <button
                          className="secondary"
                          onClick={() => {
                            setPendingAmounts(null);
                            setPendingRecords(null);
                            setRecognition(null);
                            setMessage("");
                          }}
                        >
                          다른 파일 선택
                        </button>
                      </div>
                      {recognition?.year !== null &&
                        recognition &&
                        recognition.year !== year && (
                          <div role="alert" className="notice warning">
                            <strong>자료와 선택한 연도가 달라요</strong>
                            <p>
                              자료는 {recognition.year}년, 현재 선택은 {year}
                              년입니다. 상단에서 연도를 변경한 뒤 다시 불러와
                              주세요.
                            </p>
                          </div>
                        )}
                      {recognition && !recognition.year && (
                        <div className="notice">
                          <p>
                            자료에서 귀속연도를 확인하지 못했어요. 발급일과
                            귀속연도는 다를 수 있어요.
                          </p>
                          <label className="choice-control">
                            <input
                              type="checkbox"
                              checked={documentYearConfirmed}
                              onChange={(e) =>
                                setDocumentYearConfirmed(e.target.checked)
                              }
                            />{" "}
                            이 문서는 {year}년 귀속 자료임을 확인했어요
                          </label>
                        </div>
                      )}
                      {pendingAmounts && (
                        <ImportReview
                          key={Object.keys(pendingAmounts).join(",")}
                          pending={pendingAmounts}
                          current={actual}
                          onChange={setPendingAmounts}
                          onApply={(amounts) => void applyImport(amounts)}
                          onCancel={() => {
                            setPendingAmounts(null);
                            setRecognition(null);
                          }}
                          disabled={
                            busy ||
                            !!(
                              recognition &&
                              ((!recognition.year && !documentYearConfirmed) ||
                                (recognition.year && recognition.year !== year))
                            )
                          }
                        />
                      )}
                      {recognition && !pendingAmounts && (
                        <Panel title="자동으로 채울 금액을 찾지 못했어요">
                          <p>
                            이 파일의 서식은 자동 인식되지 않았어요. 원본을
                            보면서 안내에 따라 직접 입력할 수 있어요.
                          </p>
                          <button
                            className="primary"
                            onClick={() => navigate("inputs")}
                          >
                            안내에 따라 직접 입력하기
                          </button>
                        </Panel>
                      )}
                      {recognition && recognition.warnings.length > 0 && (
                        <details className="import-cautions">
                          <summary>인식 범위와 확인할 점</summary>
                          {recognition.warnings.map((w) => (
                            <p key={w}>{w}</p>
                          ))}
                          <p>
                            자료에 없는 항목은 기존 값을 유지해요. 확인하지 못한
                            값만 나중에 입력할 수 있어요.
                          </p>
                        </details>
                      )}
                      {pendingRecords && (
                        <Panel title="백업을 복원하기 전에 확인해 주세요">
                          <p>
                            아래 귀속연도는 백업 내용으로 교체되고, 다른 연도는
                            유지됩니다.
                          </p>
                          {pendingRecords.map((r) => (
                            <details key={r.year}>
                              <summary>
                                {r.year}년 · 자료 확인률 {completion(r.amounts)}
                                %
                              </summary>
                              {fields.map(([key, label]) => (
                                <DataRow
                                  key={key}
                                  label={label}
                                  text={
                                    r.amounts[key].status === "unknown"
                                      ? "미입력"
                                      : r.amounts[key].status ===
                                          "notApplicable"
                                        ? "해당 없음"
                                        : won(r.amounts[key].amount)
                                  }
                                />
                              ))}
                            </details>
                          ))}
                          <div className="panel-actions">
                            <button
                              className="secondary"
                              onClick={() => setPendingRecords(null)}
                            >
                              취소
                            </button>
                            <button
                              className="primary"
                              disabled={!pendingRecords.length}
                              onClick={() => void applyImport()}
                            >
                              확인한 연도 복원
                            </button>
                          </div>
                        </Panel>
                      )}
                    </>
                  )}
                </div>
              )}

              {page === "history" && (
                <Panel title="귀속연도별 자료 비교">
                  <p>
                    연도별 세법을 적용한 자동 세액 비교는 아직 지원하지
                    않습니다. 입력값과 영수증 차액을 비교합니다.
                  </p>
                  <div
                    className="table-wrap"
                    role="region"
                    aria-label="연도별 자료 비교"
                    tabIndex={0}
                  >
                    <table>
                      <thead>
                        <tr>
                          <th>귀속연도</th>
                          <th>총급여</th>
                          <th>자료 확인률</th>
                          <th>입력 결정세액 기준 차액</th>
                          <th>열기</th>
                        </tr>
                      </thead>
                      <tbody>
                        {records.length ? (
                          [...records]
                            .sort((a, b) => b.year - a.year)
                            .map((r) => (
                              <tr key={r.year}>
                                <td>{r.year}년</td>
                                <td>{won(value(r.amounts.salary))}</td>
                                <td>{completion(r.amounts)}%</td>
                                <td>
                                  <Delta
                                    n={calculate(r.amounts, r.year).total}
                                  />
                                </td>
                                <td>
                                  <button
                                    className="secondary"
                                    onClick={() => {
                                      switchYear(r.year);
                                      navigate("inputs");
                                    }}
                                  >
                                    자료 보기
                                  </button>
                                </td>
                              </tr>
                            ))
                        ) : (
                          <tr>
                            <td colSpan={5}>저장된 연도별 자료가 없습니다.</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </Panel>
              )}

              {page === "reports" && (
                <Panel title="나의 연말정산 준비 보고서">
                  <img
                    src={`${import.meta.env.BASE_URL}favicon.svg`}
                    width="36"
                    height="36"
                    alt="TAX PLAN"
                  />
                  <p>
                    작성일 {new Date().toLocaleDateString("ko-KR")} · {year}년 ·
                    규칙 {result.version} · 확인률 {progress}%
                  </p>
                  <p className="notice">
                    자동 세법 계산이 아닌 입력 자료 보고서입니다. 인쇄 화면에서
                    PDF로 저장할 수 있습니다. PDF 파일 직접 생성은 구현 대기
                    중입니다. Excel 보고서는 입력 자료를 내보냅니다.
                  </p>
                  <div className="button-row">
                    <button className="primary" onClick={() => window.print()}>
                      <FileText size={17} />
                      인쇄 / PDF로 저장
                    </button>
                    <button
                      className="secondary"
                      onClick={() =>
                        download(
                          `tax-plan-${year}.csv`,
                          csvReport(current),
                          "text/csv;charset=utf-8",
                        )
                      }
                    >
                      CSV 보고서
                    </button>
                    <button
                      className="secondary"
                      onClick={async () => {
                        try {
                          download(
                            `tax-plan-${year}.xlsx`,
                            await excelReport(current),
                            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                          );
                        } catch {
                          setMessage("Excel 보고서 생성에 실패했습니다.");
                        }
                      }}
                    >
                      Excel 보고서
                    </button>
                  </div>
                  <DataRow
                    label="소득세 차액"
                    text={<Delta n={result.national} />}
                  />
                  <DataRow
                    label="지방소득세 차액"
                    text={<Delta n={result.local} />}
                  />
                  {fields.map(([key, label]) => (
                    <DataRow
                      key={key}
                      label={label}
                      text={`${actual[key].status === "unknown" ? "미입력" : actual[key].status === "notApplicable" ? "해당 없음" : actual[key].source === "skipped" ? "0원 (건너뜀)" : won(actual[key].amount)}`}
                    />
                  ))}
                  <h3>계산 및 출처</h3>
                  <p>
                    기납부세액 − 입력 결정세액. 자동 예상세액은 미지원입니다.
                  </p>
                  {(rules?.sources ?? []).map((s) => (
                    <p className="report-source" key={s.url}>
                      {s.title}: {s.url}
                    </p>
                  ))}
                </Panel>
              )}

              {page === "settings" && (
                <>
                  <Panel title="데이터 백업과 복구">
                    <p>
                      자료는 이 브라우저의 IndexedDB에 저장합니다. 브라우저
                      데이터 삭제나 기기 변경에 대비해 백업하세요.
                    </p>
                    <label>
                      백업 암호 (선택 · 12자 이상)
                      <input
                        type="password"
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                    </label>
                    <div className="button-row">
                      <button
                        className="primary"
                        disabled={busy}
                        onClick={() => void exportBackup()}
                      >
                        JSON 백업 다운로드
                      </button>
                      <button
                        className="secondary"
                        onClick={() => navigate("imports")}
                      >
                        백업 복원
                      </button>
                      <button
                        className="secondary"
                        onClick={async () => {
                          try {
                            await saveQueue.current;
                            setRecords(await database.loadAll());
                            setStorageFailed(false);
                            setSaveState("기기 내 자동 저장");
                            setMessage("저장된 데이터를 다시 불러왔습니다.");
                          } catch {
                            setMessage(
                              "저장소 접근에 실패했습니다. 현재 자료를 백업하세요.",
                            );
                          }
                        }}
                      >
                        저장소 다시 불러오기
                      </button>
                    </div>
                    <p className="muted">
                      암호화 백업은 AES-GCM / PBKDF2로 보호하며 비밀번호를
                      저장하지 않습니다. 비밀번호를 분실하면 복구할 수 없습니다.
                      암호 미입력 시 평문 JSON 파일입니다.
                    </p>
                  </Panel>
                  <Panel title="화면과 체험">
                    <button
                      className="secondary"
                      onClick={() => setDark(!dark)}
                    >
                      {dark ? "라이트 모드로 변경" : "다크 모드로 변경"}
                    </button>
                    <button
                      className="secondary"
                      onClick={() => {
                        setDemo(demoRecord(year));
                        navigate("dashboard");
                      }}
                    >
                      가상 데이터 체험
                    </button>
                    <p>
                      설치는 지원 브라우저의 ‘앱 설치 / 홈 화면 추가’를
                      이용하세요. 오프라인은 첫 온라인 방문 후 앱 기본 화면을
                      캐시합니다. 원본 문서는 캐시하지 않습니다.
                    </p>
                  </Panel>
                  <Panel title="개인정보와 삭제">
                    <p>
                      서버·로그인·외부 분석 도구 없이 동작합니다. 파일 파싱은
                      로컬에서 처리하며 원본을 영구 보관하지 않습니다.
                    </p>
                    <div className="button-row">
                      <button
                        className="danger"
                        disabled={!!demo}
                        onClick={() => {
                          setDeleteMode("year");
                          setDeletePhrase("");
                        }}
                      >
                        {year}년 자료 삭제
                      </button>
                      <button
                        className="danger"
                        disabled={!!demo}
                        onClick={() => {
                          setDeleteMode("all");
                          setDeletePhrase("");
                        }}
                      >
                        모든 연도 삭제
                      </button>
                    </div>
                    {deleteMode && (
                      <div className="notice">
                        <label>
                          {deleteMode === "all" ? "모든 연도" : `${year}년`}의
                          금액·시나리오·체크리스트·소비 기록을 삭제합니다.
                          확인하려면 ‘삭제’를 입력하세요.
                          <input
                            value={deletePhrase}
                            onChange={(e) => setDeletePhrase(e.target.value)}
                          />
                        </label>
                        <button
                          className="danger"
                          disabled={deletePhrase !== "삭제"}
                          onClick={async () => {
                            try {
                              await saveQueue.current;
                              if (deleteMode === "all")
                                await database.removeAll();
                              else await database.removeYear(year);
                              setRecords(await database.loadAll());
                              setDeleteMode(null);
                              setMessage("선택한 자료를 삭제했습니다.");
                            } catch {
                              setMessage(
                                "삭제에 실패했습니다. 저장소 접근을 확인하세요.",
                              );
                            }
                          }}
                        >
                          삭제 확정
                        </button>
                        <button
                          className="secondary"
                          onClick={() => setDeleteMode(null)}
                        >
                          취소
                        </button>
                      </div>
                    )}
                  </Panel>
                </>
              )}
            </>
          )}
          <div className="scope-note">
            <ShieldCheck size={18} />
            <span>
              {page === "calculation"
                ? "입력 영수증의 정산 차액과 공식 근거를 확인한 일반 한도를 보여드려요."
                : rules
                  ? `${year}년 근로소득공제 적용 · 전체 세법을 반영한 자동 예상 환급액은 아직 제공하지 않습니다.`
                  : `${year}년 자료는 기록과 영수증 차액 확인에 사용합니다.`}{" "}
              <a href="#calculation">
                적용 범위 확인 <ChevronRight size={13} />
              </a>
            </span>
          </div>
          <footer>
            <span>
              <ShieldCheck size={14} /> 내 기기에서 관리하는 연말정산
            </span>
            <span>
              TAX PLAN · 준비용 v0.1 <CircleHelp size={14} />
            </span>
          </footer>
        </main>
      </div>
    </div>
  );
}
function DataRow({ label, text }: { label: string; text: React.ReactNode }) {
  return (
    <div className="data-row">
      <span>{label}</span>
      <strong>{text}</strong>
    </div>
  );
}
