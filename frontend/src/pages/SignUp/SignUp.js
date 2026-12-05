import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AppLayout from "../../components/layout/AppLayout";
import styles from "../../components/layout/AppLayout.module.css";
import { apiBaseUrl } from "../../utils/api";

const authApi = `${apiBaseUrl}/auth`;
const idPattern = /^(?=.*[a-zA-Z])(?=.*\d)[a-zA-Z\d]{5,16}$/;
const passwordPattern = /^(?=.*[a-z])(?=.*\d)[a-zA-Z\d@$!%*?&]{8,16}$/;

async function post(path, body) {
    const response = await fetch(`${authApi}/${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    });
    if (!response.ok) {
        const { message } = await response.json().catch(() => ({}));
        throw new Error([message].flat().filter(Boolean).join(" ") || "요청을 처리하지 못했어요. 다시 시도해 주세요.");
    }
}

export default function SignUp() {
    const navigate = useNavigate();
    const emailField = useRef(null);
    const [values, setValues] = useState({ username: "", userId: "", password: "", passwordConfirm: "", email: "", token: "" });
    const [idStatus, setIdStatus] = useState(null);
    const [mailStatus, setMailStatus] = useState(null);
    const [error, setError] = useState("");
    const [sending, setSending] = useState(false);
    const [saving, setSaving] = useState(false);

    function change(event) {
        const { id, value } = event.target;
        setValues((previous) => ({ ...previous, [id]: value }));
        setError("");
        if (id === "userId") setIdStatus(null);
        if (id === "email") {
            setMailStatus(null);
            setValues((previous) => ({ ...previous, token: "" }));
        }
    }

    async function checkId() {
        const id = values.userId;
        if (!id) return;
        if (!idPattern.test(id)) {
            setIdStatus({ id, text: "영문과 숫자를 모두 포함해 5~16자로 입력해 주세요." });
            return;
        }
        try {
            const response = await fetch(`${authApi}/${id}`);
            const available = response.status === 404;
            setIdStatus({ id, available, text: available ? "사용할 수 있는 아이디예요." : response.ok ?
                "이미 사용 중인 아이디예요." : "아이디를 확인하지 못했어요." });
        } catch {
            setIdStatus({ id, text: "아이디를 확인하지 못했어요." });
        }
    }

    async function sendCode() {
        if (!emailField.current.reportValidity()) return;
        setSending(true);
        setMailStatus(null);
        try {
            await post("send-token", { email: values.email });
            setMailStatus({ success: true, text: "인증번호를 보냈어요. 3분 안에 입력해 주세요." });
        } catch (requestError) {
            setMailStatus({ success: false, text: requestError.message });
        } finally {
            setSending(false);
        }
    }

    async function register(event) {
        event.preventDefault();
        if (!idPattern.test(values.userId)) return setError("아이디는 영문과 숫자를 포함해 5~16자로 입력해 주세요.");
        if (!passwordPattern.test(values.password)) return setError("비밀번호는 소문자와 숫자를 포함해 8~16자로 입력해 주세요.");
        if (values.password !== values.passwordConfirm) return setError("비밀번호가 일치하지 않아요.");
        setSaving(true);
        setError("");
        try {
            await post("register", values);
            navigate("/", { replace: true });
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setSaving(false);
        }
    }

    return (
        <AppLayout title="회원가입" narrow navigation={false}>
            <div className={`${styles.card} ${styles.formCard}`}>
                <form className={styles.form} onSubmit={register}>
                    <label htmlFor="username">이름</label>
                    <input className={styles.field} id="username" autoComplete="name" value={values.username} onChange={change} required />
                    <label htmlFor="userId">아이디</label>
                    <input className={styles.field} id="userId" autoComplete="username" value={values.userId} onChange={change} onBlur={checkId} required />
                    {idStatus?.id === values.userId && <p className={idStatus.available ? styles.success : styles.error} role="status">{idStatus.text}</p>}
                    <label htmlFor="password">비밀번호</label>
                    <input className={styles.field} type="password" id="password" autoComplete="new-password" value={values.password} onChange={change} required />
                    <label htmlFor="passwordConfirm">비밀번호 확인</label>
                    <input className={styles.field} type="password" id="passwordConfirm" autoComplete="new-password" value={values.passwordConfirm} onChange={change} required />
                    <label htmlFor="email">이메일</label>
                    <div className={styles.fieldRow}>
                        <input className={styles.field} ref={emailField} type="email" id="email" autoComplete="email" value={values.email} onChange={change} readOnly={sending} required />
                        <button className={styles.secondaryButton} type="button" disabled={sending || saving} onClick={sendCode}>{sending ? "전송 중…" : "인증번호 전송"}</button>
                    </div>
                    {mailStatus && <p className={mailStatus.success ? styles.success : styles.error} role="status">{mailStatus.text}</p>}
                    <label htmlFor="token">인증번호</label>
                    <input className={styles.field} type="text" inputMode="numeric" autoComplete="one-time-code" id="token" maxLength={6} pattern="[0-9]{6}" value={values.token} onChange={change} required />
                    {error && <p className={styles.error} role="alert">{error}</p>}
                    <button className={styles.button} type="submit" disabled={saving || sending}>{saving ? "가입 중…" : "회원가입"}</button>
                </form>
                <p className={styles.formFooter}>이미 회원이신가요? <Link to="/">로그인</Link></p>
            </div>
        </AppLayout>
    );
}
