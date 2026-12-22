import { useEffect, useRef, useState } from "react";
import {
  ArrowDownToLine,
  ArrowRight,
  Bell,
  BookOpen,
  Calculator,
  CalendarCheck,
  Check,
  ChevronRight,
  CircleHelp,
  CreditCard,
  FileInput,
  FileText,
  FlaskConical,
  LayoutDashboard,
  ListChecks,
  Menu,
  Moon,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  TrendingUp,
  X,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AmountInput } from "../components/AmountInput";
import {
  type Amounts,
  type FieldKey,
  type GroupKey,
  type TaxRecord,
  completion,
  demoRecord,
  emptyRecord,
  fields,
  groups,
  value,
  won,
} from "../domain/model";
import { analyze, calculate } from "../domain/tax";
import { rules2026 } from "../rules/2026";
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
  ["calculation", "상세 계산", Calculator],
  ["analysis", "절세 분석", Sparkles],
  ["simulation", "시뮬레이션", FlaskConical],
  ["spending", "소비 관리", CreditCard],
  ["planning", "절세 계획", CalendarCheck],
  ["history", "연도별 비교", TrendingUp],
  ["guide", "가이드", BookOpen],
  ["reports", "리포트", ArrowDownToLine],
  ["settings", "설정", Settings],
] as const;
type Page = (typeof navigation)[number][0];
const checkItems = [
  "이전 직장 원천징수영수증 확인",
  "부양가족 자격·중복 공제 확인",
  "간소화 자료와 실제 증빙 대조",
  "의료비·실손보험 수령액 확인",
  "주거·교육·기부 증빙 준비",
  "회사 제출 일정 확인",
];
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
  positive = false,
}: {
  label: string;
  amount: string;
  hint: string;
  positive?: boolean;
}) {
  return (
    <div className="metric">
      <span>{label}</span>
      <strong className={positive ? "green" : ""}>{amount}</strong>
      <small>{hint}</small>
    </div>
  );
}
function Delta({ n }: { n: number | null }) {
  return (
    <span className={n === null ? "" : n >= 0 ? "green" : "orange"}>
      {n === null
        ? "계산 대기"
        : `${n >= 0 ? "환급" : "추가납부"} ${won(Math.abs(n))}`}
    </span>
  );
}

export function App() {
  const [records, setRecords] = useState<TaxRecord[]>([]);
  const [year, setYear] = useState(2026);
  const [ready, setReady] = useState(false);
  const [storageFailed, setStorageFailed] = useState(false);
  const [saveState, setSaveState] = useState("불러오는 중");
  const [message, setMessage] = useState("");
  const [page, setPage] = useState<Page>(getPage);
  const [menu, setMenu] = useState(false);
  const [dark, setDark] = useState(false);
  const [demo, setDemo] = useState<TaxRecord | null>(null);
  const [draft, setDraft] = useState<Amounts | null>(null);
  const [scenarioName, setScenarioName] = useState("나의 계획");
  const [pendingAmounts, setPendingAmounts] = useState<Partial<Amounts> | null>(
    null,
  );
  const [pendingRecords, setPendingRecords] = useState<TaxRecord[] | null>(
    null,
  );
  const [pdfText, setPdfText] = useState("");
  const [busy, setBusy] = useState(false);
  const [password, setPassword] = useState("");
  const [deleteMode, setDeleteMode] = useState<"year" | "all" | null>(null);
  const [deletePhrase, setDeletePhrase] = useState("");
  const [month, setMonth] = useState(1);
  const [monthlyAmount, setMonthlyAmount] = useState("");
  const [category, setCategory] =
    useState<TaxRecord["monthly"][number]["category"]>("creditCard");
  const [budget, setBudget] = useState("1000000");
  const [liquid, setLiquid] = useState("500000");
  const [allowLock, setAllowLock] = useState(false);
  const [notification, setNotification] = useState(
    "앱을 열었을 때 일정 확인을 도와드립니다.",
  );
  const saveQueue = useRef(Promise.resolve());
  const revision = useRef(0);
  const current =
    demo ?? records.find((r) => r.year === year) ?? emptyRecord(year);
  const result = calculate(current.amounts, current.year);
  const progress = completion(current.amounts);
  const recommendations = analyze(current.amounts);
  const actual = current.amounts;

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
      setMenu(false);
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
      return r;
    });
  const onFile = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    setPendingAmounts(null);
    setPendingRecords(null);
    setPdfText("");
    try {
      if (file.size > 10 * 1024 * 1024)
        throw new Error("10MB 이하 파일만 지원합니다.");
      if (file.name.toLowerCase().endsWith(".pdf"))
        setPdfText(await extractPdf(file));
      else if (/\.xlsx?$/i.test(file.name))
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
      setMessage("파일을 읽었습니다. 미리보기를 확인한 후 반영하세요.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "파일을 읽을 수 없습니다.");
    } finally {
      setBusy(false);
      setPassword("");
    }
  };
  const applyImport = async () => {
    try {
      if (pendingRecords) {
        if (demo) throw new Error("체험 모드를 종료한 후 백업을 복원하세요.");
        await saveQueue.current;
        await database.restore(pendingRecords);
        const all = await database.loadAll();
        setRecords(all);
        setYear(pendingRecords[0]?.year ?? year);
        setDraft(null);
        setStorageFailed(false);
        setSaveState("기기 내 자동 저장");
        setPendingRecords(null);
      } else if (pendingAmounts) {
        update((r) => {
          Object.assign(r.amounts, pendingAmounts);
          return r;
        });
        setPendingAmounts(null);
      }
      setMessage("확인한 자료를 반영했습니다.");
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
    setDemo(null);
    setDraft(null);
    setPendingAmounts(null);
  };
  const monthly = Array.from({ length: 12 }, (_, index) => ({
    name: `${index + 1}월`,
    amount: current.monthly
      .filter((m) => m.month === index + 1)
      .reduce((sum, m) => sum + m.amount, 0),
  }));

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
        <div className="nav-caption">MY TAX WORKSPACE</div>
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
              {id === "simulation" && <span className="new-tag">NEW</span>}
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
            <span>나의 절세 워크스페이스</span>
          </div>
          <div className="topbar-actions">
            <label className="year-select">
              <span className="sr-only">귀속연도</span>
              <select
                value={year}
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
        <main id="main" tabIndex={-1}>
          <div className="page-heading">
            <div>
              <div className="eyebrow">{year} TAX PLANNING</div>
              <h1>{navigation.find(([id]) => id === page)?.[1]}</h1>
              <p>
                {page === "dashboard"
                  ? "차근차근 준비하는 연말정산, 올해의 절세 계획을 시작해 보세요."
                  : "입력한 자료는 현재 기기 안에서만 처리됩니다."}
              </p>
            </div>
            {page === "dashboard" && (
              <button className="primary" onClick={() => navigate("inputs")}>
                <FileText size={17} /> 자료 입력하기 <ArrowRight size={17} />
              </button>
            )}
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
                  setDraft(null);
                }}
              >
                체험 종료
              </button>
            </div>
          )}
          <div className="rule-notice">
            <ShieldCheck size={18} />
            <span>
              {year === 2026
                ? "2026년 세법 검증 중"
                : `${year}년 계산 규칙 미지원`}{" "}
              · 자동 예상 환급액과 절세 효과는 아직 제공하지 않습니다.{" "}
              <a href="#guide">
                적용 범위 확인 <ChevronRight size={13} />
              </a>
            </span>
          </div>
          {!ready ? (
            <Panel title="자료를 불러오고 있어요">
              <p>기기 저장소를 확인 중입니다.</p>
            </Panel>
          ) : (
            <>
              {page === "dashboard" && (
                <>
                  <section className="hero">
                    <div className="hero-content">
                      <span className="hero-label">
                        <span className="dot" /> 나의 연말정산 준비 현황
                      </span>
                      <h2>
                        작은 확인이 모여,
                        <br />
                        <span>든든한 연말정산이 돼요.</span>
                      </h2>
                      <p>
                        소득부터 공제 증빙까지 한곳에.
                        <br />
                        자료를 정리하고 놓친 항목을 확인하세요.
                      </p>
                      <button onClick={() => navigate("analysis")}>
                        놓친 자료 확인하기 <ArrowRight size={17} />
                      </button>
                    </div>
                    <div className="hero-illustration" aria-hidden="true">
                      <div className="float-chip">
                        CHECK <Check size={18} />
                      </div>
                      <div className="illustration-paper">
                        <div className="paper-line" />
                        <div className="paper-line short" />
                        <div className="paper-amount">₩</div>
                        <div className="paper-bars">
                          <i />
                          <i />
                          <i />
                          <i />
                        </div>
                      </div>
                      <div className="float-circle">
                        <TrendingUp size={34} />
                      </div>
                    </div>
                  </section>
                  <div className="metrics">
                    <Metric
                      label="연간 총급여"
                      amount={won(value(actual.salary))}
                      hint="비과세 제외 · 이전 직장 합산"
                    />
                    <Metric
                      label="기납부세액 합계"
                      amount={
                        value(actual.prepaidNational) !== null &&
                        value(actual.prepaidLocal) !== null
                          ? won(
                              value(actual.prepaidNational)! +
                                value(actual.prepaidLocal)!,
                            )
                          : "미입력"
                      }
                      hint="소득세 + 지방소득세"
                    />
                    <Metric
                      label="입력 결정세액 기준 차액"
                      amount={
                        result.total === null
                          ? "자료 확인 필요"
                          : `${result.total >= 0 ? "환급" : "추가납부"} ${won(Math.abs(result.total))}`
                      }
                      hint="자동 예상액 아님 · 영수증 입력 기준"
                      positive={result.total !== null && result.total >= 0}
                    />
                    <Metric
                      label="추가 절세 가능액"
                      amount="검증 대기"
                      hint="전체 세법 확인 후 제공 예정"
                    />
                  </div>
                  <div className="dashboard-grid">
                    <Panel
                      title="공제 자료 준비 현황"
                      action={
                        <button
                          className="text-button"
                          onClick={() => navigate("inputs")}
                        >
                          전체 보기 <ChevronRight size={15} />
                        </button>
                      }
                    >
                      <div className="progress-summary">
                        <strong>
                          {progress}
                          <span>%</span>
                        </strong>
                        <div>
                          자료 확인률<small>절세 점수와 다릅니다.</small>
                        </div>
                      </div>
                      <div className="progress-track">
                        <i style={{ width: `${progress}%` }} />
                      </div>
                      <div className="group-progress">
                        {(Object.entries(groups) as [GroupKey, string][])
                          .filter(([key]) => key !== "settlement")
                          .map(([key, label]) => {
                            const items = fields.filter(([, , g]) => g === key);
                            const done = items.filter(
                              ([k]) => actual[k].status !== "unknown",
                            ).length;
                            return (
                              <button
                                key={key}
                                onClick={() => navigate("inputs")}
                              >
                                <span>{label}</span>
                                <span>
                                  {done}/{items.length}
                                  <ChevronRight size={14} />
                                </span>
                              </button>
                            );
                          })}
                      </div>
                    </Panel>
                    <Panel
                      title="월별 소비 기록"
                      action={
                        <button
                          className="text-button"
                          onClick={() => navigate("spending")}
                        >
                          기록하기 <ChevronRight size={15} />
                        </button>
                      }
                    >
                      {current.monthly.length ? (
                        <div className="chart">
                          <ResponsiveContainer width="100%" height={260}>
                            <BarChart data={monthly}>
                              <CartesianGrid
                                strokeDasharray="3 3"
                                vertical={false}
                              />
                              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                              <YAxis
                                tickFormatter={(n) => `${n / 10000}만`}
                                width={55}
                                tick={{ fontSize: 11 }}
                              />
                              <Tooltip formatter={(n) => won(Number(n))} />
                              <Bar
                                dataKey="amount"
                                name="소비금액"
                                fill="#4775ef"
                                radius={[5, 5, 0, 0]}
                              />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      ) : (
                        <div className="empty">
                          <CreditCard size={32} />
                          <h3>아직 소비 기록이 없어요</h3>
                          <p>월별 기록을 추가하면 소비 흐름을 볼 수 있어요.</p>
                          <button
                            className="secondary"
                            onClick={() => navigate("spending")}
                          >
                            첫 기록 추가하기
                          </button>
                        </div>
                      )}
                      <p className="muted small">
                        월별 기록은 분석용입니다. 공제 입력액에 자동 합산하지
                        않습니다.
                      </p>
                    </Panel>
                    <Panel
                      title="먼저 확인하면 좋은 항목"
                      action={<Sparkles size={19} className="blue" />}
                    >
                      {recommendations.slice(0, 3).map((item, i) => (
                        <button
                          className="recommend-row"
                          key={item.key}
                          onClick={() => navigate("analysis")}
                        >
                          <span className={`recommend-icon tint-${i}`}>
                            {i === 0 ? (
                              <FileText size={21} />
                            ) : i === 1 ? (
                              <ShieldCheck size={21} />
                            ) : (
                              <ListChecks size={21} />
                            )}
                          </span>
                          <span>
                            <strong>{item.title}</strong>
                            <small>
                              {item.missing
                                ? `${item.missing}개 항목 확인 필요`
                                : "자료 확인됨 · 자격은 별도 확인"}
                            </small>
                          </span>
                          <ChevronRight size={18} />
                        </button>
                      ))}
                    </Panel>
                    <Panel
                      title="연말정산 준비 체크리스트"
                      action={
                        <span className="badge">
                          {current.checklist.length}/{checkItems.length}
                        </span>
                      }
                    >
                      <Checklist
                        items={checkItems.slice(0, 4)}
                        checked={current.checklist}
                        toggle={(label) =>
                          update((r) => {
                            r.checklist = r.checklist.includes(label)
                              ? r.checklist.filter((x) => x !== label)
                              : [...r.checklist, label];
                            return r;
                          })
                        }
                      />
                      <button
                        className="text-button"
                        onClick={() => navigate("planning")}
                      >
                        나의 준비 계획 보기 <ArrowRight size={15} />
                      </button>
                    </Panel>
                  </div>
                  {!records.length && !demo && (
                    <div className="demo-callout">
                      <div>
                        <strong>처음이라면, 가상 데이터로 둘러보세요</strong>
                        <p>
                          실제 데이터를 입력하기 전에 화면과 기능을 확인할 수
                          있어요.
                        </p>
                      </div>
                      <button
                        className="secondary"
                        onClick={() => {
                          setDemo(demoRecord(year));
                          setDraft(null);
                        }}
                      >
                        체험 시작 <ArrowRight size={16} />
                      </button>
                    </div>
                  )}
                </>
              )}

              {page === "inputs" && (
                <>
                  <div className="notice">
                    비과세를 제외한 연간 합계를 입력하세요. 미입력과 0원은
                    다릅니다. 해당하지 않는 항목은 직접 ‘해당 없음’을
                    선택하세요. 카드 특별 사용액은 일반 카드 금액에서 제외해
                    중복을 방지하세요.
                  </div>
                  {(Object.entries(groups) as [GroupKey, string][]).map(
                    ([group, label], i) => (
                      <details
                        className="input-group"
                        key={group}
                        open={i === 0 || undefined}
                      >
                        <summary>
                          <span>{label}</span>
                          <span>
                            {
                              fields.filter(
                                ([k, , g]) =>
                                  actual[k].status !== "unknown" && g === group,
                              ).length
                            }
                            /{fields.filter(([, , g]) => g === group).length}{" "}
                            확인
                          </span>
                        </summary>
                        {group === "settlement" && (
                          <p className="notice">
                            원천징수영수증의 결정세액을 그대로 입력하세요. 앱이
                            자동 산출한 결정세액이 아닙니다.
                          </p>
                        )}
                        <div className="form-grid">
                          {fields
                            .filter(([, , g]) => g === group)
                            .map(([key, label]) => (
                              <AmountInput
                                key={key}
                                label={label}
                                money={actual[key]}
                                onChange={(m) => updateAmount(key, m)}
                              />
                            ))}
                        </div>
                      </details>
                    ),
                  )}
                  <Panel title="자격 검토가 필요한 항목">
                    <p>
                      부양가족, 무주택·세대주 여부, 중소기업 감면·혼인·자녀
                      공제의 상세 자격 판정은 구현 대기 중입니다. 현재 금액
                      기록만 가능하며 자동 세액 계산에는 적용되지 않습니다.
                    </p>
                  </Panel>
                </>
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
                        amount={
                          result.national === null
                            ? "미입력"
                            : won(result.national)
                        }
                        hint="양수는 환급 · 음수는 추가납부"
                      />
                      <Metric
                        label="지방소득세"
                        amount={
                          result.local === null ? "미입력" : won(result.local)
                        }
                        hint="국세에 임의 비율을 곱하지 않습니다."
                      />
                    </div>
                    <div className="calculation-total">
                      <strong>합계</strong>
                      <Delta n={result.total} />
                    </div>
                  </Panel>
                  <Panel title="근로소득금액 참고 계산">
                    <p className="notice">
                      국세청 일반 산식과 대조한 참고값입니다. {year}년 최종 세법
                      검증·전체 공제 적용 전이므로 예상 환급액으로 사용하지
                      마세요.
                    </p>
                    <DataRow label="총급여" text={won(value(actual.salary))} />
                    <DataRow
                      label="근로소득공제 (참고)"
                      text={won(result.deduction)}
                    />
                    <DataRow
                      label="근로소득금액 (참고)"
                      text={won(result.earnedIncome)}
                    />
                    <DataRow
                      label="과세표준 → 산출세액 → 공제·감면 → 결정세액"
                      text="자동 계산 미지원"
                    />
                    <p className="muted">
                      규칙: {result.version} · 확인일 {rules2026.checkedAt}
                    </p>
                  </Panel>
                </>
              )}

              {page === "analysis" && (
                <>
                  <Panel title="지출 전에, 자료 누락부터 확인하세요">
                    <p>
                      우선순위는 소득 자료 → 기존 증빙 → 추가 납입 검토입니다.
                      아래 내용은 준비 안내이며 자격 판정이나 세금 감소액 추천이
                      아닙니다.
                    </p>
                    <p className="muted">
                      절세 점수: 산식과 적격 항목 검증 전이므로 제공하지
                      않습니다.
                    </p>
                  </Panel>
                  <div className="cards-grid">
                    {recommendations.map((item) => (
                      <Panel key={item.key} title={item.title}>
                        <span className="badge">
                          {item.missing
                            ? `미입력 ${item.missing}개`
                            : "자료 확인됨"}
                        </span>
                        <p>{item.detail}</p>
                        <DataRow
                          label="자격·세금 감소·마감일"
                          text="별도 확인 필요"
                        />
                        <DataRow
                          label="자료 확인에 필요한 추가 납입"
                          text="없음"
                        />
                        <button
                          className="secondary"
                          onClick={() => navigate("inputs")}
                        >
                          자료 확인하기 <ArrowRight size={16} />
                        </button>
                      </Panel>
                    ))}
                  </div>
                </>
              )}

              {page === "simulation" && (
                <>
                  <Panel title="원본과 분리해서 계획해 보세요">
                    <p>
                      시나리오는 원본 입력을 바꾸지 않습니다. 결정세액을 직접
                      변경하는 비교만 지원합니다. 연금·기부·카드 추가 지출의
                      세금 효과와 예산 최적화는 검증 대기 중입니다.
                    </p>
                    <div className="form-grid">
                      <label>
                        추가 예산 (원)
                        <input
                          type="number"
                          min="0"
                          value={budget}
                          onChange={(e) => setBudget(e.target.value)}
                        />
                      </label>
                      <label>
                        유지할 유동성 (원)
                        <input
                          type="number"
                          min="0"
                          value={liquid}
                          onChange={(e) => setLiquid(e.target.value)}
                        />
                      </label>
                    </div>
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={allowLock}
                        onChange={(e) => setAllowLock(e.target.checked)}
                      />
                      장기 납입 검토 허용
                    </label>
                    <p className="notice">
                      계획에 사용할 수 있는 예산:{" "}
                      {won(
                        Math.max(
                          0,
                          (Number(budget) || 0) - (Number(liquid) || 0),
                        ),
                      )}{" "}
                      · {allowLock ? "장기 납입 검토 허용" : "유동성 유지 우선"}{" "}
                      · 자동 배분은 미지원
                    </p>
                    <button
                      className="secondary"
                      onClick={() => setDraft(structuredClone(actual))}
                    >
                      현재 자료로 시나리오 시작 / 초기화
                    </button>
                  </Panel>
                  {draft && (
                    <Panel title="비교용 자료">
                      <div className="form-grid">
                        {(
                          [
                            "pensionSaving",
                            "irp",
                            "assessedNational",
                            "assessedLocal",
                          ] as FieldKey[]
                        ).map((key) => (
                          <AmountInput
                            key={key}
                            label={fields.find(([k]) => k === key)![1]}
                            money={draft[key]}
                            onChange={(m) => setDraft({ ...draft, [key]: m })}
                          />
                        ))}
                      </div>
                      <DataRow
                        label="원본 정산 차액"
                        text={<Delta n={result.total} />}
                      />
                      <DataRow
                        label="시나리오 정산 차액"
                        text={<Delta n={calculate(draft, year).total} />}
                      />
                      <p className="muted">
                        연금 납입액 변경만으로 정산 차액은 바뀌지 않습니다. 연금
                        잔존자산·현금 부담·실제 세금 효과는 자동 산정하지
                        않습니다.
                      </p>
                      <label>
                        시나리오 이름
                        <input
                          maxLength={60}
                          value={scenarioName}
                          onChange={(e) => setScenarioName(e.target.value)}
                        />
                      </label>
                      <button
                        className="primary"
                        disabled={
                          !scenarioName.trim() || current.scenarios.length >= 20
                        }
                        onClick={() => {
                          update((r) => {
                            r.scenarios.push({
                              id: crypto.randomUUID(),
                              name: scenarioName.trim(),
                              amounts: structuredClone(draft),
                            });
                            return r;
                          });
                          setMessage("시나리오를 저장했습니다.");
                        }}
                      >
                        시나리오 저장
                      </button>
                    </Panel>
                  )}
                  <Panel title="저장한 시나리오">
                    {current.scenarios.length ? (
                      current.scenarios.map((s) => (
                        <div className="scenario-row" key={s.id}>
                          <div>
                            <strong>{s.name}</strong>
                            <p>
                              <Delta n={calculate(s.amounts, year).total} />
                            </p>
                          </div>
                          <button
                            className="secondary"
                            onClick={() => setDraft(structuredClone(s.amounts))}
                          >
                            열기
                          </button>
                          <button
                            className="text-button"
                            onClick={() =>
                              update((r) => {
                                r.scenarios = r.scenarios.filter(
                                  (x) => x.id !== s.id,
                                );
                                return r;
                              })
                            }
                          >
                            삭제
                          </button>
                        </div>
                      ))
                    ) : (
                      <p className="muted">아직 저장한 시나리오가 없습니다.</p>
                    )}
                  </Panel>
                </>
              )}

              {page === "imports" && (
                <>
                  <Panel title="자료를 기기에서 안전하게 불러오기">
                    <div className="upload-zone">
                      <FileInput size={34} />
                      <h3>백업 JSON · 템플릿 CSV·Excel · 텍스트 PDF</h3>
                      <p>
                        10MB 이하. 파일은 외부로 전송하거나 영구 저장하지
                        않습니다.
                      </p>
                      <label className="primary file-label">
                        파일 선택
                        <input
                          type="file"
                          accept=".json,.csv,.xlsx,.xls,.pdf"
                          disabled={busy}
                          onChange={(e) => {
                            void onFile(e.target.files?.[0]);
                            e.target.value = "";
                          }}
                        />
                      </label>
                    </div>
                    <label>
                      암호화 백업 비밀번호 (해당하는 경우)
                      <input
                        type="password"
                        autoComplete="off"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                    </label>
                    <button
                      className="text-button"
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
                    <p className="notice">
                      PDF는 텍스트 미리보기만 지원합니다. 홈택스·급여명세서의
                      금액 자동 인식은 구현 대기입니다. Excel은 첫 시트의
                      field,amount 두 열 템플릿만 지원합니다. 스캔본·암호 PDF는
                      수동 입력하세요.
                    </p>
                    {busy && <p role="status">파일을 처리하고 있습니다…</p>}
                  </Panel>
                  {pdfText && (
                    <Panel title="PDF 텍스트 미리보기">
                      <p>
                        추출된 텍스트를 확인하고 자료 입력 화면에 직접
                        옮겨주세요. 금액을 자동 반영하지 않습니다.
                      </p>
                      <pre className="pdf-preview">{pdfText}</pre>
                      <button
                        className="secondary"
                        onClick={() => {
                          setPdfText("");
                          navigate("inputs");
                        }}
                      >
                        확인 후 수동 입력
                      </button>
                      <button
                        className="text-button"
                        onClick={() => setPdfText("")}
                      >
                        텍스트 지우기
                      </button>
                    </Panel>
                  )}
                  {pendingAmounts && (
                    <Panel title="가져온 금액을 확인하세요">
                      <p>
                        동일 항목은 합산하지 않고 현재 금액을 덮어씁니다. 적용
                        전 수정할 수 있습니다.
                      </p>
                      <div className="form-grid">
                        {Object.entries(pendingAmounts).map(([key, m]) => (
                          <AmountInput
                            key={key}
                            label={fields.find(([k]) => k === key)![1]}
                            money={m}
                            onChange={(next) =>
                              setPendingAmounts({
                                ...pendingAmounts,
                                [key]: next,
                              })
                            }
                          />
                        ))}
                      </div>
                      <button
                        className="primary"
                        onClick={() => void applyImport()}
                      >
                        확인한 금액 반영
                      </button>
                      <button
                        className="text-button"
                        onClick={() => setPendingAmounts(null)}
                      >
                        취소
                      </button>
                    </Panel>
                  )}
                  {pendingRecords && (
                    <Panel title="백업 복원 미리보기">
                      <p>
                        아래 귀속연도는 백업 자료로 교체됩니다. 다른 연도는
                        유지합니다.
                      </p>
                      {pendingRecords.map((r) => (
                        <details key={r.year}>
                          <summary>
                            {r.year}년 · 확인률 {completion(r.amounts)}% ·
                            시나리오 {r.scenarios.length}개 · 월별{" "}
                            {r.monthly.length}건
                          </summary>
                          {fields.map(([key, label]) => (
                            <DataRow
                              key={key}
                              label={label}
                              text={`${r.amounts[key].status} · ${won(r.amounts[key].amount)}`}
                            />
                          ))}
                        </details>
                      ))}
                      <button
                        className="primary"
                        disabled={!pendingRecords.length}
                        onClick={() => void applyImport()}
                      >
                        확인한 연도 복원
                      </button>
                      <button
                        className="text-button"
                        onClick={() => setPendingRecords(null)}
                      >
                        취소
                      </button>
                    </Panel>
                  )}
                </>
              )}

              {page === "spending" && (
                <>
                  <Panel title="월별 소비 기록">
                    <p>
                      일반/전통시장/교통/문화비 중 한 분류만 선택하세요. 특별
                      사용액을 일반 카드 금액에 중복 입력하지 마세요. 이 기록은
                      연간 공제 입력과 별도로 관리됩니다.
                    </p>
                    <div className="form-grid">
                      <label>
                        월
                        <select
                          value={month}
                          onChange={(e) => setMonth(Number(e.target.value))}
                        >
                          {monthly.map((m, i) => (
                            <option value={i + 1} key={i}>
                              {m.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        분류
                        <select
                          value={category}
                          onChange={(e) =>
                            setCategory(e.target.value as typeof category)
                          }
                        >
                          {fields
                            .filter(([, , g]) => g === "spending")
                            .map(([key, label]) => (
                              <option key={key} value={key}>
                                {label}
                              </option>
                            ))}
                        </select>
                      </label>
                      <label>
                        금액 (원)
                        <input
                          inputMode="numeric"
                          value={monthlyAmount}
                          onChange={(e) => setMonthlyAmount(e.target.value)}
                        />
                      </label>
                    </div>
                    <button
                      className="primary"
                      onClick={() => {
                        if (
                          !/^\d+$/.test(monthlyAmount) ||
                          Number(monthlyAmount) > 1e12
                        ) {
                          setMessage("0 이상 1조원 이하의 정수를 입력하세요.");
                          return;
                        }
                        update((r) => {
                          r.monthly = [
                            ...r.monthly.filter(
                              (m) =>
                                !(m.month === month && m.category === category),
                            ),
                            { month, category, amount: Number(monthlyAmount) },
                          ];
                          return r;
                        });
                        setMonthlyAmount("");
                        setMessage(
                          "해당 월·분류의 금액을 저장했습니다. 같은 분류는 교체됩니다.",
                        );
                      }}
                    >
                      월·분류 합계 저장
                    </button>
                  </Panel>
                  <Panel title="연간 소비 합계">
                    <DataRow
                      label="월별 기록 합계"
                      text={won(
                        current.monthly.reduce((s, m) => s + m.amount, 0),
                      )}
                    />
                    {monthly.map((m, i) => (
                      <DataRow key={i} label={m.name} text={won(m.amount)} />
                    ))}
                    {current.monthly.map((m) => (
                      <div
                        className="data-row"
                        key={`${m.month}-${m.category}`}
                      >
                        <span>
                          {m.month}월 ·{" "}
                          {fields.find(([k]) => k === m.category)![1]} ·{" "}
                          {won(m.amount)}
                        </span>
                        <button
                          className="text-button"
                          onClick={() =>
                            update((r) => {
                              r.monthly = r.monthly.filter(
                                (x) =>
                                  x.month !== m.month ||
                                  x.category !== m.category,
                              );
                              return r;
                            })
                          }
                        >
                          삭제
                        </button>
                      </div>
                    ))}
                  </Panel>
                  <Panel title="결제수단 추천 · 준비 중">
                    <p>
                      할인·적립·전월 실적 조건과 공제 중복 규칙을 검증하기
                      전에는 결제수단 변경을 추천하지 않습니다.
                    </p>
                  </Panel>
                </>
              )}

              {page === "planning" && (
                <>
                  <Panel title="나의 연간 준비 계획">
                    <p>
                      연중: 증빙 정리 → 연말: 빠진 항목 확인 → 다음 해: 회사
                      일정에 맞춰 제출. 회사별 마감일을 반드시 확인하세요.
                    </p>
                    <Checklist
                      items={checkItems}
                      checked={current.checklist}
                      toggle={(label) =>
                        update((r) => {
                          r.checklist = r.checklist.includes(label)
                            ? r.checklist.filter((x) => x !== label)
                            : [...r.checklist, label];
                          return r;
                        })
                      }
                    />
                  </Panel>
                  <Panel title="기기 알림">
                    <p>{notification}</p>
                    <p className="muted">
                      브라우저를 닫은 상태의 예약 알림은 지원하지 않습니다. 이
                      버튼은 알림 권한 확인과 즉시 테스트만 수행합니다.
                    </p>
                    <button
                      className="secondary"
                      onClick={async () => {
                        if (!("Notification" in window)) {
                          setNotification(
                            "이 브라우저에서는 알림을 지원하지 않습니다.",
                          );
                          return;
                        }
                        try {
                          const permission =
                            await Notification.requestPermission();
                          setNotification(
                            permission === "granted"
                              ? "알림이 허용되었습니다. 예약 발송은 지원하지 않습니다."
                              : "알림이 허용되지 않았습니다. 체크리스트를 이용하세요.",
                          );
                          if (permission === "granted") {
                            const reg =
                              await navigator.serviceWorker?.getRegistration();
                            if (reg)
                              await reg.showNotification("TAX PLAN 준비 체크", {
                                body: "회사 제출 일정과 증빙 자료를 확인하세요.",
                              });
                            else new Notification("TAX PLAN 준비 체크");
                          }
                        } catch {
                          setNotification(
                            "알림을 표시하지 못했습니다. 브라우저 설정을 확인하세요.",
                          );
                        }
                      }}
                    >
                      <Bell size={17} />
                      알림 권한·테스트
                    </button>
                  </Panel>
                </>
              )}

              {page === "history" && (
                <Panel title="귀속연도별 자료 비교">
                  <p>
                    연도별 세법을 적용한 자동 세액 비교는 아직 지원하지
                    않습니다. 입력값과 영수증 차액을 비교합니다.
                  </p>
                  <div className="table-wrap">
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
                                    className="text-button"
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

              {page === "guide" && (
                <>
                  <Panel title="계산 범위와 검증 상태">
                    <p>
                      현재 자동 예상 결정세액·환급액·절세 추천 효과는 제공하지
                      않습니다. 근로소득공제 일반 산식의 참고 계산과 입력한
                      영수증의 차액만 제공합니다.
                    </p>
                    <DataRow
                      label="귀속연도 / 규칙 버전"
                      text={`2026 / ${rules2026.version}`}
                    />
                    <DataRow
                      label="검증 상태 / 확인일"
                      text={`부분 확인 / ${rules2026.checkedAt}`}
                    />
                    <DataRow
                      label="부양가족·카드·주거·의료·교육·기부·감면·지방세"
                      text="2026 자동 계산 미지원"
                    />
                    <p>
                      미입력은 알 수 없는 값입니다. 0원은 확인한 금액이며 ‘해당
                      없음’과 구분됩니다. 소비 합계와 증빙 확인률은 절세 점수가
                      아닙니다.
                    </p>
                  </Panel>
                  <Panel title="공식 출처">
                    {rules2026.sources.map((source) => (
                      <div className="source-row" key={source.url}>
                        <a href={source.url} target="_blank" rel="noreferrer">
                          {source.title} ↗
                        </a>
                        <p>{source.scope}</p>
                      </div>
                    ))}
                    <a
                      href="https://www.hometax.go.kr/"
                      target="_blank"
                      rel="noreferrer"
                    >
                      홈택스 ↗
                    </a>
                  </Panel>
                  <Panel title="사용 순서">
                    <ol>
                      <li>소득과 기납부세액을 입력합니다.</li>
                      <li>기존 증빙을 확인하고 미입력 항목을 정리합니다.</li>
                      <li>PDF 텍스트 또는 CSV를 확인 후 반영합니다.</li>
                      <li>
                        영수증의 결정세액을 입력해 국세와 지방세 차액을
                        확인합니다.
                      </li>
                      <li>백업을 다운로드하고 회사 제출 자료와 대조합니다.</li>
                    </ol>
                  </Panel>
                </>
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
                      text={`${actual[key].status === "unknown" ? "미입력" : actual[key].status === "notApplicable" ? "해당 없음" : won(actual[key].amount)}`}
                    />
                  ))}
                  <h3>계산 및 출처</h3>
                  <p>
                    기납부세액 − 입력 결정세액. 자동 예상세액은 미지원입니다.
                  </p>
                  {rules2026.sources.map((s) => (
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
                      className="text-button"
                      onClick={() => {
                        setDemo(demoRecord(year));
                        setDraft(null);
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
                              setDraft(null);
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
                          className="text-button"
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
function Checklist({
  items,
  checked,
  toggle,
}: {
  items: string[];
  checked: string[];
  toggle: (s: string) => void;
}) {
  return (
    <div className="checklist">
      {items.map((item) => (
        <label
          className={checked.includes(item) ? "check done" : "check"}
          key={item}
        >
          <input
            type="checkbox"
            checked={checked.includes(item)}
            onChange={() => toggle(item)}
          />
          <span>{item}</span>
        </label>
      ))}
    </div>
  );
}
