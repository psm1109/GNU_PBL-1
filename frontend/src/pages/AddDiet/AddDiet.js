import { useState, useEffect } from "react";
import styles from "./AddDiet.module.css";
import { Link, useLocation, useNavigate } from "react-router-dom";
import AppLayout from "../../components/layout/AppLayout";
import layout from "../../components/layout/AppLayout.module.css";
import { formatCalories, formatFoodWeight, getFoodCalories } from "../../utils/foodCalories";
import { apiBaseUrl } from "../../utils/api";

const AddDiet = () => {
    const location = useLocation();
    const { type } = location.state || {};

    const navigate = useNavigate();

    const [searchValue, setSearchValue] = useState("");
    const [foodList, setFoodList] = useState([]);
    const [errorMsg, setErrorMsg] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [saving, setSaving] = useState(false);
    const itemsPerPage = 7;
    const pageCount = Math.ceil(foodList.length / itemsPerPage);
    const pageStart = (currentPage - 1) * itemsPerPage;
    const currentFoods = foodList.slice(pageStart, pageStart + itemsPerPage);
    const selectedCount = foodList.filter((food) => food.isChecked).length;

    useEffect(() => {
        if (!type) {
            navigate("/main"); // 이미 로그인한 상태면 메인 페이지로 리다이렉트
        }
    }, [type, navigate]);

    // 음식 검색 기능
    const foodSearch = async (event) => {
        event.preventDefault();
        if (!searchValue.trim()) return;

        const token = sessionStorage.getItem("access_token");
        const response = await fetch(`${apiBaseUrl}/diet/${encodeURIComponent(searchValue.trim())}`, {
            method: "GET",
            headers: { Authorization: `Bearer ${token}` },
        }).catch(() => null);

        if (response?.ok) {
            const data = await response.json();
            setFoodList(data.map((food) => ({ ...food, isChecked: false })));
            setErrorMsg("");
            setCurrentPage(1);
        } else {
            setFoodList([]);
            setErrorMsg(response?.status === 404 ? `"${searchValue}" 항목을 찾을 수 없습니다.` : "식품을 검색하지 못했어요. 다시 시도해 주세요.");
        }
    };
    //페이지네이션 페이지 변경
    const handlePageChange = (page) => {
        if (page < 1 || page > pageCount) return;
        setCurrentPage(page);
    };
    //체크박스 변경
    const handleCheckboxChange = (index) => {
        setFoodList((previous) => previous.map((food, foodIndex) => index === foodIndex ? { ...food, isChecked: !food.isChecked } : food));
    };

    //음식 저장 api호출
    const saveDiet = async () => {
        const selectedFoods = foodList.filter((food) => food.isChecked).map(({ isChecked, _id, ...result }) => result);
        if (!selectedFoods.length || saving) return;
        setSaving(true);
        setErrorMsg("");
        const token = sessionStorage.getItem("access_token");
        const response = await fetch(`${apiBaseUrl}/diet/save`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
            body: JSON.stringify({
                type: type,
                foods: selectedFoods,
            }),
        }).catch(() => null);
        if (response?.ok) {
            navigate("/main");
        } else {
            setErrorMsg("식단을 저장하지 못했어요. 다시 시도해 주세요.");
            setSaving(false);
        }
    };

    return (
        <AppLayout title="식품 추가" headerAside={<Link className={layout.secondaryButton} to="/main">식단으로</Link>}>
            <section className={`${layout.card} ${styles.searchCard}`} aria-label="식품 검색">
                <form className={layout.fieldRow} onSubmit={foodSearch}>
                    <input className={layout.field} type="search" aria-label="식품 이름" placeholder="음식 찾기" value={searchValue} onChange={(event) => setSearchValue(event.target.value)} disabled={saving} />
                    <button className={layout.button} type="submit" disabled={saving}>검색</button>
                </form>
                {errorMsg && <p className={layout.error} role="alert">{errorMsg}</p>}
            </section>
            {foodList.length > 0 && (
                <section className={`${layout.card} ${styles.results}`} aria-labelledby="food-results-title">
                    <div className={styles.resultsHeading}>
                        <h2 id="food-results-title">검색 결과</h2>
                        <span role="status">{foodList.length.toLocaleString("ko-KR")}개 식품</span>
                    </div>
                    <ul className={styles.foods}>
                        {currentFoods.map((food, index) => {
                            const details = [formatFoodWeight(food.식품중량), food.업체명].filter(Boolean).join(" · ");
                            const calories = getFoodCalories(food);
                            return (
                                <li key={food._id?.$oid ?? food._id ?? index}>
                                    <label className={food.isChecked ? styles.selected : undefined}>
                                        <span className={styles.foodName}>
                                            <strong>{food.식품명}</strong>
                                            {details && <small>{details}</small>}
                                        </span>
                                        <span className={calories === null ? styles.noCalories : styles.calories}>
                                            {calories === null ? "칼로리 정보 없음" : formatCalories(calories)}
                                        </span>
                                        <input type="checkbox" checked={food.isChecked} disabled={saving} onChange={() => handleCheckboxChange(pageStart + index)} />
                                    </label>
                                </li>
                            );
                        })}
                    </ul>
                    {pageCount > 1 && (
                        <div className={styles.pagination} role="group" aria-label="검색 결과 페이지">
                            <button type="button" className={layout.secondaryButton} disabled={currentPage <= 1} onClick={() => handlePageChange(currentPage - 1)}>이전</button>
                            <span aria-live="polite">{currentPage} / {pageCount}</span>
                            <button type="button" className={layout.secondaryButton} disabled={currentPage >= pageCount} onClick={() => handlePageChange(currentPage + 1)}>다음</button>
                        </div>
                    )}
                    {selectedCount > 0 && (
                        <button className={`${layout.button} ${styles.save}`} type="button" onClick={saveDiet} disabled={saving}>
                            {saving ? "저장 중…" : `${selectedCount}개 식품 저장`}
                        </button>
                    )}
                </section>
            )}
        </AppLayout>
    );
};

export default AddDiet;
