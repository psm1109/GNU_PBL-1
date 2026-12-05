import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AppLayout from "../../components/layout/AppLayout";
import styles from "../../components/layout/AppLayout.module.css";
import { apiBaseUrl } from "../../utils/api";

export default function SignIn() {
    const navigate = useNavigate();
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    const openProfile = useCallback(async (token, signal) => {
        const response = await fetch(`${apiBaseUrl}/user/profile`, {
            headers: { Authorization: `Bearer ${token}` },
            signal,
        });
        if (signal?.aborted) return;
        if (response.ok) navigate("/main", { replace: true });
        else if (response.status === 404) navigate("/createUserProfile", { replace: true });
        else if (response.status === 401) {
            sessionStorage.removeItem("access_token");
            setError("세션이 만료됐어요. 다시 로그인해 주세요.");
        } else throw new Error("Profile request failed");
    }, [navigate]);

    useEffect(() => {
        const token = sessionStorage.getItem("access_token");
        if (!token) return;
        const controller = new AbortController();
        setBusy(true);
        openProfile(token, controller.signal).catch(() => {
            if (!controller.signal.aborted) setError("프로필을 불러오지 못했어요. 다시 시도해 주세요.");
        }).finally(() => {
            if (!controller.signal.aborted) setBusy(false);
        });
        return () => controller.abort();
    }, [openProfile]);

    async function logIn(event) {
        event.preventDefault();
        setBusy(true);
        setError("");
        try {
            const response = await fetch(`${apiBaseUrl}/auth/login`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ userId: username, password }),
            });
            if (response.status === 401) {
                setError("아이디 또는 비밀번호를 확인해 주세요.");
                return;
            }
            if (!response.ok) throw new Error("Login failed");
            const { access_token: token } = await response.json();
            sessionStorage.setItem("access_token", token);
            await openProfile(token);
        } catch {
            setError("로그인 요청에 실패했어요. 다시 시도해 주세요.");
        } finally {
            setBusy(false);
        }
    }

    return (
        <AppLayout title="로그인" narrow navigation={false}>
            <div className={`${styles.card} ${styles.formCard}`}>
                <form className={styles.form} onSubmit={logIn}>
                    <label htmlFor="loginUsername">아이디</label>
                    <input className={styles.field} id="loginUsername" value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" required />
                    <label htmlFor="loginPassword">비밀번호</label>
                    <input className={styles.field} type="password" id="loginPassword" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required />
                    {error && <p className={styles.error} role="alert">{error}</p>}
                    <button className={styles.button} type="submit" disabled={busy}>{busy ? "확인 중…" : "로그인"}</button>
                </form>
                <p className={styles.formFooter}>계정이 없으신가요? <Link to="/signUp">회원가입</Link></p>
            </div>
        </AppLayout>
    );
}
