import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import AppLayout from "../../components/layout/AppLayout";
import ProfileFields, { readProfileFields } from "../../components/profile/ProfileFields";
import styles from "../../components/layout/AppLayout.module.css";
import { apiBaseUrl } from "../../utils/api";

export default function CreateUserProfile() {
    const navigate = useNavigate();
    const token = sessionStorage.getItem("access_token");
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);

    async function saveProfile(event) {
        event.preventDefault();
        const profile = readProfileFields(event.currentTarget);
        setError("");
        setSaving(true);
        try {
            const response = await fetch(`${apiBaseUrl}/user/register`, {
                method: "POST",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
                body: JSON.stringify(profile),
            });
            if (response.status === 401) {
                sessionStorage.removeItem("access_token");
                navigate("/", { replace: true });
            } else if (response.ok) {
                navigate("/main", { replace: true });
            } else {
                setError("입력한 정보를 확인해 주세요.");
            }
        } catch {
            setError("프로필을 저장하지 못했어요. 다시 시도해 주세요.");
        } finally {
            setSaving(false);
        }
    }

    if (!token) return <Navigate to="/" replace />;

    return (
        <AppLayout title="프로필 등록" narrow navigation={false}>
            <section className={`${styles.card} ${styles.formCard}`}>
                <form className={styles.form} onSubmit={saveProfile}>
                    <ProfileFields />
                    {error && <p className={styles.error} role="alert">{error}</p>}
                    <button className={styles.button} type="submit" disabled={saving}>{saving ? "등록 중…" : "프로필 등록"}</button>
                </form>
            </section>
        </AppLayout>
    );
}
