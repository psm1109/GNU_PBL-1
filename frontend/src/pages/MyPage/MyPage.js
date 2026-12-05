import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import AppLayout from "../../components/layout/AppLayout";
import ProfileFields, { activities, genders, readProfileFields } from "../../components/profile/ProfileFields";
import layout from "../../components/layout/AppLayout.module.css";
import styles from "./MyPage.module.css";
import { apiBaseUrl } from "../../utils/api";

export default function MyPage() {
    const navigate = useNavigate();
    const token = sessionStorage.getItem("access_token");
    const [profile, setProfile] = useState(null);
    const [status, setStatus] = useState("loading");
    const [editing, setEditing] = useState(false);
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState("");
    const [saved, setSaved] = useState(false);
    const editButton = useRef(null);
    const firstField = useRef(null);
    const saveRequest = useRef(null);

    useEffect(() => {
        if (!token) return;
        const controller = new AbortController();
        async function loadProfile() {
            try {
                const response = await fetch(`${apiBaseUrl}/user/profile`, {
                    headers: { Authorization: `Bearer ${token}` },
                    signal: controller.signal,
                });
                if (controller.signal.aborted) return;
                if (response.status === 401) {
                    sessionStorage.removeItem("access_token");
                    navigate("/", { replace: true });
                } else if (response.status === 404) {
                    setStatus("missing");
                } else if (response.ok) {
                    const record = await response.json();
                    if (!controller.signal.aborted) {
                        setProfile(record);
                        setStatus("ready");
                    }
                } else {
                    setStatus("error");
                }
            } catch {
                if (!controller.signal.aborted) setStatus("error");
            }
        }
        loadProfile();
        return () => {
            controller.abort();
            saveRequest.current?.abort();
        };
    }, [token, navigate]);

    useEffect(() => {
        if (editing) firstField.current?.focus();
    }, [editing]);

    function closeEditor() {
        setEditing(false);
        setSaveError("");
        editButton.current?.focus();
    }

    function toggleEditor() {
        if (saving) return;
        if (editing) {
            closeEditor();
            return;
        }
        setSaved(false);
        setEditing(true);
    }

    async function saveProfile(event) {
        event.preventDefault();
        if (saveRequest.current) return;
        const updatedFields = readProfileFields(event.currentTarget);
        const controller = new AbortController();
        saveRequest.current = controller;
        setSaving(true);
        setSaveError("");
        try {
            const response = await fetch(`${apiBaseUrl}/user/profile`, {
                method: "PUT",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
                signal: controller.signal,
                body: JSON.stringify(updatedFields),
            });
            if (controller.signal.aborted) return;
            if (response.status === 401) {
                sessionStorage.removeItem("access_token");
                navigate("/", { replace: true });
            } else if (response.status === 404) {
                closeEditor();
                setStatus("missing");
            } else if (response.status === 400) {
                setSaveError("입력한 정보를 확인해 주세요.");
            } else if (response.ok) {
                const updatedProfile = await response.json();
                if (controller.signal.aborted) return;
                setProfile(updatedProfile);
                closeEditor();
                setSaved(true);
            } else {
                throw new Error();
            }
        } catch {
            if (!controller.signal.aborted) setSaveError("프로필을 저장하지 못했어요. 다시 시도해 주세요.");
        } finally {
            saveRequest.current = null;
            if (!controller.signal.aborted) setSaving(false);
        }
    }

    function logout() {
        sessionStorage.clear();
        navigate("/", { replace: true });
    }

    if (!token) return <Navigate to="/" replace />;

    return (
        <AppLayout title="마이페이지" hideTitle narrow>
            <section className={`${layout.summary} ${styles.profile}`} aria-labelledby="profile-title">
                <div className={styles.profileHeader}>
                    <h2 id="profile-title">내 프로필</h2>
                    {status === "ready" && (
                        <button ref={editButton} className={layout.secondaryButton} type="button"
                            aria-expanded={editing} aria-disabled={saving}
                            aria-controls={editing ? "profile-editor" : undefined} onClick={toggleEditor}>
                            프로필 수정
                        </button>
                    )}
                </div>
                {status === "loading" && <p role="status">프로필을 불러오는 중이에요.</p>}
                {status === "error" && <p role="alert">프로필을 불러오지 못했어요.</p>}
                {status === "missing" && <Link className={layout.secondaryButton} to="/createUserProfile">프로필 등록</Link>}
                {status === "ready" && (
                    <dl className={styles.details}>
                        <div><dt>아이디</dt><dd>{profile.userId}</dd></div>
                        <div><dt>나이</dt><dd>{profile.age}세</dd></div>
                        <div><dt>키</dt><dd>{profile.height} cm</dd></div>
                        <div><dt>체중</dt><dd>{profile.weight} kg</dd></div>
                        <div><dt>성별</dt><dd>{genders[profile.gender] ?? "—"}</dd></div>
                        <div><dt>활동 수준</dt><dd>{activities[profile.activityLevel] ?? "—"}</dd></div>
                    </dl>
                )}
                {saved && <p className={styles.saved} role="status">프로필을 저장했어요.</p>}
            </section>
            {editing && (
                <section id="profile-editor" className={`${layout.card} ${layout.formCard} ${styles.editor}`} aria-labelledby="profile-editor-title">
                    <h2 id="profile-editor-title">프로필 정보 수정</h2>
                    <form onSubmit={saveProfile}>
                        <fieldset className={layout.form} disabled={saving}>
                            <ProfileFields profile={profile} firstFieldRef={firstField} />
                            {saveError && <p className={layout.error} role="alert">{saveError}</p>}
                            <div className={styles.actions}>
                                <button className={layout.secondaryButton} type="button" onClick={closeEditor}>취소</button>
                                <button className={layout.button} type="submit">{saving ? "저장 중…" : "저장"}</button>
                            </div>
                        </fieldset>
                    </form>
                </section>
            )}
            <section className={`${layout.card} ${styles.account}`} aria-labelledby="account-title">
                <h2 id="account-title">계정</h2>
                <button className={layout.secondaryButton} type="button" onClick={logout}>로그아웃</button>
            </section>
        </AppLayout>
    );
}
