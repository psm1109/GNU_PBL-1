import { useId } from "react";
import styles from "../layout/AppLayout.module.css";

export const activities = ["거의 운동하지 않음", "가벼운 운동", "중간 정도의 운동", "강도 높은 운동", "매우 강도 높은 운동"];
export const genders = { male: "남자", female: "여자" };

export function readProfileFields(form) {
    const fields = new FormData(form);
    return {
        height: Number(fields.get("height")),
        weight: Number(fields.get("weight")),
        gender: fields.get("gender"),
        age: Number(fields.get("age")),
        activityLevel: Number(fields.get("activityLevel")),
    };
}

export default function ProfileFields({ profile, firstFieldRef }) {
    const id = useId();

    return (
        <>
            <label htmlFor={`${id}-height`}>키 (cm)</label>
            <input className={styles.field} id={`${id}-height`} name="height" type="number" min="1" step="any" required
                defaultValue={profile?.height} ref={firstFieldRef} />
            <label htmlFor={`${id}-weight`}>체중 (kg)</label>
            <input className={styles.field} id={`${id}-weight`} name="weight" type="number" min="1" step="any" required defaultValue={profile?.weight} />
            <label htmlFor={`${id}-gender`}>성별</label>
            <select className={styles.field} id={`${id}-gender`} name="gender" defaultValue={profile?.gender ?? ""} required>
                <option value="" disabled>선택</option>
                {Object.entries(genders).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
            <label htmlFor={`${id}-age`}>나이</label>
            <input className={styles.field} id={`${id}-age`} name="age" type="number" min="0" required defaultValue={profile?.age} />
            <label htmlFor={`${id}-activity`}>활동 수준</label>
            <select className={styles.field} id={`${id}-activity`} name="activityLevel" defaultValue={profile?.activityLevel ?? ""} required>
                <option value="" disabled>선택</option>
                {activities.map((label, index) => <option key={label} value={index}>{label}</option>)}
            </select>
        </>
    );
}
