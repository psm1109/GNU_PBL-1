import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import AppLayout from "../../components/layout/AppLayout";
import layout from "../../components/layout/AppLayout.module.css";
import styles from "./Dashboard.module.css";
import { apiBaseUrl } from "../../utils/api";
import { useStepTracker } from "../../steps/StepTracker";

const api = `${apiBaseUrl}/diet/dashboard`;
const number = new Intl.NumberFormat("ko-KR");
const axisNumber = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const weekday = new Intl.DateTimeFormat("ko-KR", { weekday: "short", timeZone: "UTC" });
const fullDate = new Intl.DateTimeFormat("ko-KR", { month: "long", day: "numeric", weekday: "long", timeZone: "UTC" });
const shortDate = (date) => date.slice(5).replace("-", "/");
const formatValue = (value, unit) => value == null ? "미기록" : `${number.format(value)} ${unit}`;

function LineChart({ days, selectedDate, field, label, unit }) {
    const values = days.map((entry) => entry[field]);
    const recorded = values.filter((value) => value !== null);
    const average = recorded.length ? Math.round(recorded.reduce((sum, value) => sum + value, 0) / recorded.length) : null;
    const highest = Math.max(1, ...recorded);
    const magnitude = 10 ** Math.floor(Math.log10(Math.max(1, highest / 3)));
    const interval = Math.ceil(highest / 3 / magnitude) * magnitude;
    const plot = { left: 38, right: 348, top: 15, bottom: 112 };
    const x = (index) => plot.left + (index * (plot.right - plot.left)) / (days.length - 1);
    const y = (value) => plot.bottom - (value * (plot.bottom - plot.top)) / (interval * 3);
    const selectedIndex = days.findIndex((entry) => entry.date === selectedDate);
    const segments = [];
    values.forEach((value, index) => {
        if (value === null) return;
        if (index === 0 || values[index - 1] === null) segments.push([]);
        segments.at(-1).push({ x: x(index), y: y(value) });
    });
    const gradientId = `${field}-fill`;

    return (
        <section className={`${layout.card} ${styles.chartCard} ${styles[field]}`} aria-labelledby={`${field}-title`}>
            <div className={styles.cardHeader}>
                <div className={styles.chartTitle}>
                    <span className={styles.swatch} aria-hidden="true" />
                    <h2 id={`${field}-title`}>{label}</h2>
                </div>
                {average !== null && <p className={styles.average}>기록일 평균 <strong>{formatValue(average, unit)}</strong></p>}
            </div>
            {recorded.length ? (
                <svg viewBox="0 0 367 141" className={styles.chart} aria-hidden="true">
                    <defs>
                        <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
                            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.27" />
                            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.03" />
                        </linearGradient>
                    </defs>
                    {[0, 1, 2, 3].map((tick) => (
                        <g key={tick}>
                            <line className={styles.gridLine} x1={plot.left} x2={plot.right} y1={y(tick * interval)} y2={y(tick * interval)} />
                            <text x={plot.left - 9} y={y(tick * interval) + 4} textAnchor="end">{axisNumber.format(tick * interval)}</text>
                        </g>
                    ))}
                    {segments.filter((points) => points.length > 1).map((points) => {
                        const start = points[0].x;
                        const end = points.at(-1).x;
                        const line = points.map((point) => `${point.x},${point.y}`).join(" ");
                        return <polygon key={start} points={`${start},${plot.bottom} ${line} ${end},${plot.bottom}`} fill={`url(#${gradientId})`} />;
                    })}
                    {selectedIndex >= 0 && <line className={styles.markerLine} x1={x(selectedIndex)} x2={x(selectedIndex)} y1={plot.top} y2={plot.bottom} />}
                    {segments.map((points) => <polyline className={styles.series} key={points[0].x} points={points.map((point) => `${point.x},${point.y}`).join(" ")} />)}
                    {days.map(({ date }, index) => {
                        const current = index === selectedIndex;
                        const value = values[index];
                        return (
                            <g key={date}>
                                {value !== null && current && <circle className={styles.halo} cx={x(index)} cy={y(value)} r="9" />}
                                {value !== null && <circle className={styles.point} cx={x(index)} cy={y(value)} r={current ? 4.5 : 3} />}
                                <text className={current ? styles.selectedAxis : undefined} x={x(index)} y="134" textAnchor="middle">{shortDate(date)}</text>
                            </g>
                        );
                    })}
                </svg>
            ) : (
                <p className={styles.empty}>최근 7일간 {label} 기록이 없어요.</p>
            )}
        </section>
    );
}

function WeekSummary({ days, selectedDate, selectDate }) {
    const selected = days.find((day) => day.date === selectedDate) ?? days.at(-1);
    const isToday = selected.date === days.at(-1).date;

    return (
        <section className={layout.summary} aria-label="날짜별 건강 기록">
            <header className={styles.summaryHeader}>
                <div>
                    <p className={styles.summaryDate}>{isToday ? "오늘의 기록" : "선택한 날의 기록"}</p>
                    <h2>{fullDate.format(new Date(selected.date))}</h2>
                </div>
                <p className={styles.period}>
                    <strong>최근 7일</strong>
                    <span>{shortDate(days[0].date)} – {shortDate(days.at(-1).date)}</span>
                </p>
            </header>
            <dl className={styles.metrics} aria-live="polite">
                <div>
                    <dt><span className={styles.stepDot} />걸음 수</dt>
                    <dd>{selected.steps == null ? "미기록" : <>{number.format(selected.steps)} <small>걸음</small></>}</dd>
                </div>
                <div>
                    <dt><span className={styles.calorieDot} />섭취 칼로리</dt>
                    <dd>{selected.calories == null ? "미기록" : <>{number.format(selected.calories)} <small>kcal</small></>}</dd>
                </div>
            </dl>
            <div className={styles.week} role="group" aria-label="날짜 선택">
                {days.map((day) => (
                    <button
                        type="button"
                        key={day.date}
                        aria-pressed={day.date === selected.date}
                        aria-label={fullDate.format(new Date(day.date))}
                        onClick={() => selectDate(day.date)}
                    >
                        <span>{weekday.format(new Date(day.date))}</span>
                        <strong>{Number(day.date.slice(-2))}</strong>
                    </button>
                ))}
            </div>
        </section>
    );
}

function Dashboard() {
    const token = sessionStorage.getItem("access_token");
    const navigate = useNavigate();
    const [days, setDays] = useState([]);
    const [selectedDate, setSelectedDate] = useState("");
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState(false);
    const [reload, setReload] = useState(0);
    const { date: today, steps, sensor, starting, requestPermission } = useStepTracker();
    const chartDays = steps == null ? days : days.map((day) => day.date === today ? { ...day, steps } : day);

    useEffect(() => {
        if (!token) return;
        const controller = new AbortController();

        async function loadDashboard() {
            setLoading(true);
            setLoadError(false);
            try {
                const response = await fetch(`${api}/summary`, {
                    headers: { Authorization: `Bearer ${token}` },
                    signal: controller.signal,
                });
                if (controller.signal.aborted) return;
                if (response.status === 401) {
                    sessionStorage.removeItem("access_token");
                    navigate("/", { replace: true });
                    return;
                }
                if (!response.ok) throw new Error();
                const entries = await response.json();
                if (!Array.isArray(entries) || entries.length !== 7) throw new Error();
                if (controller.signal.aborted) return;
                setDays(entries);
                setSelectedDate(entries.at(-1).date);
            } catch {
                if (!controller.signal.aborted) setLoadError(true);
            } finally {
                if (!controller.signal.aborted) setLoading(false);
            }
        }

        loadDashboard();
        return () => controller.abort();
    }, [token, navigate, reload, today]);

    if (!token) return <Navigate to="/" replace />;

    return (
        <AppLayout title="대시보드" hideTitle>
                {(sensor === "permission" || sensor === "denied") && (
                    <div className={`${layout.card} ${styles.statusCard}`}>
                        {sensor === "denied" && <p role="alert">브라우저에서 움직임 센서 권한을 확인해 주세요.</p>}
                        <button type="button" className={styles.action} disabled={starting} onClick={requestPermission}>
                            {starting ? "권한 확인 중…" : "움직임 센서 허용"}
                        </button>
                    </div>
                )}
                {loading && <p className={`${layout.card} ${styles.statusCard}`} role="status">기록을 불러오는 중이에요.</p>}
                {loadError && (
                    <div className={`${layout.card} ${styles.statusCard}`} role="alert">
                        <p>기록을 불러오지 못했어요.</p>
                        <button className={styles.action} type="button" onClick={() => setReload(reload + 1)}>다시 시도</button>
                    </div>
                )}
                {!loading && !loadError && days.length > 0 && (
                    <>
                        <WeekSummary days={chartDays} selectedDate={selectedDate} selectDate={setSelectedDate} />
                        <div className={styles.charts}>
                            <LineChart days={chartDays} selectedDate={selectedDate} field="steps" label="걸음 수" unit="걸음" />
                            <LineChart days={days} selectedDate={selectedDate} field="calories" label="섭취 칼로리" unit="kcal" />
                        </div>
                    </>
                )}
        </AppLayout>
    );
}

export default Dashboard;
