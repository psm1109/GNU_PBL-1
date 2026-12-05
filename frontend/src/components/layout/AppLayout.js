import { NavLink } from "react-router-dom";
import homeIcon from "../../assets/images/homeImage.png";
import dashboardIcon from "../../assets/images/dashboardImage.png";
import profileIcon from "../../assets/images/personImage.png";
import styles from "./AppLayout.module.css";

const destinations = [
    { to: "/main", label: "홈", icon: homeIcon },
    { to: "/dashboard", label: "대시보드", icon: dashboardIcon },
    { to: "/myPage", label: "마이페이지", icon: profileIcon },
];

export default function AppLayout({ title, hideTitle = false, headerAside, children, narrow = false, navigation = true }) {
    return (
        <div className={styles.frame}>
            <main className={`${styles.container} ${narrow ? styles.narrow : ""} ${navigation ? "" : styles.noNavigation}`}>
                {hideTitle && <h1 className={styles.visuallyHidden}>{title}</h1>}
                {(!hideTitle || headerAside) && (
                    <header className={hideTitle ? `${styles.header} ${styles.headerAsideOnly}` : styles.header}>
                        {!hideTitle && <h1>{title}</h1>}
                        {headerAside}
                    </header>
                )}
                {children}
            </main>
            {navigation && (
                <nav className={styles.navigation} aria-label="하단 메뉴">
                    <ul>
                        {destinations.map(({ to, label, icon }) => (
                            <li key={to}>
                                <NavLink to={to}>
                                    <img src={icon} alt="" />
                                    <span>{label}</span>
                                </NavLink>
                            </li>
                        ))}
                    </ul>
                </nav>
            )}
        </div>
    );
}
