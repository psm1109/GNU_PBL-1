import { useEffect, useRef, useState } from "react";
import styles from "./Main.module.css";
import { useNavigate } from "react-router-dom";
import AppLayout from "../../components/layout/AppLayout";
import layout from "../../components/layout/AppLayout.module.css";
import { formatCalories, formatFoodWeight, getFoodCalories } from "../../utils/foodCalories";
import { apiBaseUrl } from "../../utils/api";
import { useStepTracker } from "../../steps/StepTracker";

const meals = [
    { type: "아침", label: "아침식사", icon: "M5.5 11a3.3 3.3 0 0 1-.8-5.8C6 4.1 8.8 3.5 12 3.5s6 .6 7.3 1.7a3.3 3.3 0 0 1-.8 5.8v7.5a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2V11Z M9 11h.1 M14.5 15.5h.1" },
    { type: "점심", label: "점심식사", icon: "M4 4v4.5a3 3 0 0 0 6 0V4 M7 4v16 M18.5 4c-2.5 2-4 5-4 8.5h4 M18.5 4v16" },
    { type: "저녁", label: "저녁식사", icon: "M3.5 16h17 M5 16v-1a7 7 0 0 1 14 0v1 M12 8V6 M10.5 6h3 M3 19h18" },
    { type: "기타", label: "기타/간식", icon: "M20 12a4.6 4.6 0 0 1-4.7-4.8 4 4 0 0 1-3.1-3.3A8.1 8.1 0 1 0 20.1 12Z M8 10h.1 M13 12h.1 M9.5 15.5h.1 M14.5 17h.1" },
];

function MealIcon({ icon }) {
    return (
        <span className={styles.mealIcon} aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <path d={icon} />
            </svg>
        </span>
    );
}

function MealFood({ food, calories, deleting, onRemove }) {
    const details = [formatFoodWeight(food.식품중량), food.업체명].filter(Boolean).join(" · ");

    return (
        <li className={styles.foodRow}>
            <div className={styles.foodName}>
                <strong>{food.식품명}</strong>
                {details && <small>{details}</small>}
            </div>
            <span className={calories === null ? styles.noCalories : styles.foodCalories}>
                {calories === null ? "칼로리 정보 없음" : formatCalories(calories)}
            </span>
            <button type="button" className={styles.remove} aria-label={`${food.식품명} 삭제`}
                aria-busy={deleting === food._id} disabled={!food._id || Boolean(deleting)} onClick={onRemove}>
                <span aria-hidden="true">×</span>
            </button>
        </li>
    );
}

const Main = () => {
    const navigate = useNavigate();
    const { steps, sensor, starting, loadFailed, saveFailed, requestPermission, retrySave } = useStepTracker();
    const [stepGoal, setStepGoal] = useState(undefined);
    const [goalInput, setGoalInput] = useState(null);
    const [savingGoal, setSavingGoal] = useState(false);
    const [goalError, setGoalError] = useState("");
    const goalInputRef = useRef(null);
    const goalButtonRef = useRef(null);
    const editingGoal = goalInput !== null;
    const [recommendCalorie, setRecommendCalorie] = useState(null);
    const [foodLists, setFoodLists] = useState({});
    const [deletingFoods, setDeletingFoods] = useState({});
    const [deleteErrors, setDeleteErrors] = useState({});
    const hasAllMeals = meals.every(({ type }) => Array.isArray(foodLists[type]));
    const consumedCalories = Object.values(foodLists).flatMap((foods) => foods ?? [])
        .reduce((total, food) => total + (getFoodCalories(food) ?? 0), 0);

    useEffect(() => {
        const controller = new AbortController();
        const token = sessionStorage.getItem("access_token");
        const options = {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal,
        };
        async function read(path, update) {
            try {
                const response = await fetch(`${apiBaseUrl}/${path}`, options);
                const data = response.ok ? await response.json() : null;
                if (!controller.signal.aborted) update(data);
            } catch {
                if (!controller.signal.aborted) update(null);
            }
        }

        read("user/recommend-calorie", setRecommendCalorie);
        read("user/step-goal", (data) => setStepGoal(Number.isSafeInteger(data?.stepGoal) && data.stepGoal > 0 ? data.stepGoal : null));
        meals.forEach(({ type }) => read(`diet/type/${encodeURIComponent(type)}`, (data) => {
            setFoodLists((previous) => ({ ...previous, [type]: Array.isArray(data) ? data : null }));
        }));
        return () => controller.abort();
    }, []);

    useEffect(() => {
        if (editingGoal) goalInputRef.current?.focus();
    }, [editingGoal]);

    function closeGoalEditor() {
        setGoalInput(null);
        setGoalError("");
        goalButtonRef.current?.focus();
    }

    function toggleGoalEditor() {
        if (savingGoal) return;
        if (editingGoal) closeGoalEditor();
        else setGoalInput(stepGoal == null ? "" : String(stepGoal));
    }

    async function saveStepGoal(event) {
        event.preventDefault();
        const value = Number(goalInput);
        if (!Number.isSafeInteger(value) || value < 1) {
            setGoalError("목표 걸음 수를 1 이상의 정수로 입력해 주세요.");
            return;
        }
        setSavingGoal(true);
        setGoalError("");
        try {
            const token = sessionStorage.getItem("access_token");
            const response = await fetch(`${apiBaseUrl}/user/step-goal`, {
                method: "PATCH",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
                body: JSON.stringify({ stepGoal: value }),
            });
            if (!response.ok) throw new Error("Failed to save step goal");
            setStepGoal(value);
            closeGoalEditor();
        } catch {
            setGoalError("목표를 저장하지 못했어요. 다시 시도해 주세요.");
        } finally {
            setSavingGoal(false);
        }
    }

    function handleNavigate(type) {
        navigate("/main/addDiet", { state: { type } });
    }

    async function handleRemoveFood(type, foodId) {
        setDeletingFoods((previous) => ({ ...previous, [type]: foodId }));
        setDeleteErrors((previous) => ({ ...previous, [type]: "" }));
        try {
            const token = sessionStorage.getItem("access_token");
            const response = await fetch(
                `${apiBaseUrl}/diet/type/${encodeURIComponent(type)}/foods/${encodeURIComponent(foodId)}`,
                { method: "DELETE", headers: { Authorization: `Bearer ${token}` } },
            );
            if (!response.ok) throw new Error("Failed to remove food");
            setFoodLists((previous) => ({ ...previous, [type]: previous[type].filter((food) => food._id !== foodId) }));
        } catch {
            setDeleteErrors((previous) => ({ ...previous, [type]: "식품을 삭제하지 못했어요. 다시 시도해 주세요." }));
        } finally {
            setDeletingFoods((previous) => ({ ...previous, [type]: null }));
        }
    }

    return (
        <AppLayout title="홈" hideTitle>
            <section className={`${layout.summary} ${styles.overview}`} aria-labelledby="today-title">
                <h2 id="today-title">오늘의 기록</h2>
                <dl className={styles.metrics}>
                    <div>
                        <dt>섭취한 칼로리</dt>
                        <dd aria-live="polite">{hasAllMeals ? formatCalories(consumedCalories) : "—"}</dd>
                    </div>
                    <div>
                        <dt>권장 섭취 칼로리</dt>
                        <dd>{Number.isFinite(recommendCalorie) ? formatCalories(recommendCalorie) : "—"}</dd>
                    </div>
                    <div className={styles.steps}>
                        <dt>걸음 수</dt>
                        <dd className={styles.stepContent}>
                            <button type="button" ref={goalButtonRef} className={`${layout.secondaryButton} ${styles.goalButton}`}
                                aria-expanded={editingGoal} aria-controls={editingGoal ? "step-goal-form" : undefined}
                                aria-disabled={savingGoal} disabled={stepGoal === undefined} onClick={toggleGoalEditor}>
                                목표 설정
                            </button>
                            <div className={styles.stepValues}>
                                <span>{steps == null ? "미기록" : `${steps.toLocaleString("ko-KR")} 걸음`}</span>
                                <small aria-live="polite">
                                    {stepGoal === undefined ? "목표 불러오는 중…" : stepGoal === null ? "목표 불러오기 실패" : `목표 ${stepGoal.toLocaleString("ko-KR")} 걸음`}
                                </small>
                            </div>
                            {steps != null && stepGoal != null && <progress max={stepGoal} value={steps} aria-label="걸음 수 목표 달성률" />}
                            {sensor === "active" && !loadFailed && <small role="status">걸음 수 자동 측정 중</small>}
                            {(sensor === "permission" || sensor === "denied") && (
                                <div className={styles.stepTracking}>
                                    <button type="button" className={layout.secondaryButton} disabled={starting} onClick={requestPermission}>
                                        {starting ? "권한 확인 중…" : "움직임 센서 허용"}
                                    </button>
                                    {sensor === "denied" && <small role="alert">브라우저에서 움직임 센서 권한을 확인해 주세요.</small>}
                                </div>
                            )}
                            {sensor === "unavailable" && <small>센서 데이터를 기다리는 중이에요.</small>}
                            {loadFailed && <p className={styles.goalError} role="alert">걸음 기록을 불러오지 못했어요. 자동으로 재시도합니다.</p>}
                            {saveFailed && (
                                <div className={styles.stepTracking}>
                                    <p className={styles.goalError} role="alert">걸음 수를 저장하지 못했어요.</p>
                                    <button type="button" className={layout.secondaryButton} onClick={retrySave}>다시 저장</button>
                                </div>
                            )}
                        </dd>
                    </div>
                </dl>
                {editingGoal && (
                    <form id="step-goal-form" className={`${layout.form} ${styles.goalForm}`} onSubmit={saveStepGoal}>
                        <label htmlFor="step-goal">하루 목표 걸음 수</label>
                        <input id="step-goal" ref={goalInputRef} className={layout.field} type="number" inputMode="numeric"
                            min="1" max={Number.MAX_SAFE_INTEGER} step="1" required disabled={savingGoal}
                            value={goalInput} onChange={(event) => setGoalInput(event.target.value)} />
                        {goalError && <p className={styles.goalError} role="alert">{goalError}</p>}
                        <div className={styles.goalActions}>
                            <button type="button" className={layout.secondaryButton} disabled={savingGoal} onClick={closeGoalEditor}>취소</button>
                            <button type="submit" className={layout.button} disabled={savingGoal}>{savingGoal ? "저장 중…" : "저장"}</button>
                        </div>
                    </form>
                )}
            </section>
            <section aria-labelledby="meals-title">
                <h2 id="meals-title" className={styles.sectionTitle}>오늘의 식단</h2>
                <div className={styles.meals}>
                    {meals.map(({ type, label, icon }) => {
                        const foodList = foodLists[type];
                        const foods = (foodList ?? []).map((food) => ({ food, calories: getFoodCalories(food) }));
                        const countLabel = foodList === undefined ? "불러오는 중…" : foodList === null ? "불러오기 실패" : `${foods.length}개 항목`;
                        const hasTotal = foods.length > 0 && foods.every(({ calories }) => calories !== null);
                        const mealTotal = hasTotal ? foods.reduce((total, { calories }) => total + calories, 0) : null;
                        return (
                            <article key={type} className={`${layout.card} ${styles.mealCard}`}>
                                <div className={styles.mealHeader}>
                                    <MealIcon icon={icon} />
                                    <h3>{label}</h3>
                                    <button type="button" className={`${layout.secondaryButton} ${styles.mealAdd}`} aria-label={`${label} 식품 추가`} onClick={() => handleNavigate(type)}>추가</button>
                                </div>
                                <details className={styles.details}>
                                    <summary className={styles.mealToggle}>
                                        <span>{countLabel}</span>
                                        {mealTotal !== null && <span className={styles.mealTotal}>합계 <strong>{formatCalories(mealTotal)}</strong></span>}
                                        <span className={styles.mealChevron} aria-hidden="true" />
                                    </summary>
                                    <div className={styles.foodPanel}>
                                        {foods.length > 0 ? (
                                            <ul className={styles.foodList}>
                                                {foods.map(({ food, calories }, index) => (
                                                    <MealFood key={food._id ?? index} food={food} calories={calories} deleting={deletingFoods[type]}
                                                        onRemove={() => handleRemoveFood(type, food._id)} />
                                                ))}
                                            </ul>
                                        ) : Array.isArray(foodList) && <p className={styles.empty}>등록된 식품이 없습니다.</p>}
                                        {deleteErrors[type] && <p className={layout.error} role="alert">{deleteErrors[type]}</p>}
                                    </div>
                                </details>
                            </article>
                        );
                    })}
                </div>
            </section>
        </AppLayout>
    );
};

export default Main;
