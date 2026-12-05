import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "./App";

test("opens the signup form from the login page", () => {
    render(<MemoryRouter><App /></MemoryRouter>);

    expect(screen.getByRole("heading", { name: "로그인" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("link", { name: "회원가입" }));

    expect(screen.getByRole("heading", { name: "회원가입" })).toBeInTheDocument();
    expect(screen.getByLabelText("이메일")).toHaveAttribute("type", "email");
    expect(screen.getByLabelText("인증번호")).toHaveAttribute("autocomplete", "one-time-code");
});

test("automatically counts motion across tabs and retries a failed save", async () => {
    const originalFetch = global.fetch;
    const originalMotion = Object.getOwnPropertyDescriptor(window, "DeviceMotionEvent");
    const originalSecureContext = Object.getOwnPropertyDescriptor(window, "isSecureContext");
    const date = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const dates = Array.from({ length: 7 }, (_, index) => ({
        date: new Date(Date.parse(date) - (6 - index) * 86_400_000).toISOString().slice(0, 10),
        steps: index === 6 ? 4200 : null,
        calories: null,
    }));
    const requestPermission = jest.fn(async () => "granted");
    Object.defineProperty(window, "DeviceMotionEvent", { configurable: true, value: { requestPermission } });
    Object.defineProperty(window, "isSecureContext", { configurable: true, value: true });

    const save = jest.fn().mockResolvedValueOnce({ ok: false }).mockResolvedValue({ ok: true });
    global.fetch = jest.fn(async (url, options) => {
        const path = new URL(url).pathname;
        if (path === "/diet/dashboard/steps") return save(JSON.parse(options.body));
        const data = path === "/diet/dashboard/summary" ? dates : [];
        return { ok: true, json: async () => data };
    });
    sessionStorage.setItem("access_token", "test-token");

    function motion(z, timeStamp) {
        const event = new Event("devicemotion");
        Object.defineProperties(event, {
            accelerationIncludingGravity: { value: { x: 0, y: 0, z } },
            timeStamp: { value: timeStamp },
        });
        fireEvent(window, event);
    }

    try {
        render(<MemoryRouter initialEntries={["/main"]}><App /></MemoryRouter>);
        await screen.findByText("4,200 걸음");
        expect(screen.queryByRole("button", { name: "걸음 측정 시작" })).not.toBeInTheDocument();
        expect(requestPermission).not.toHaveBeenCalled();
        motion(9.81, 0);
        motion(11.5, 100);
        motion(11.6, 450);
        motion(9.81, 470);
        motion(11.5, 500);
        expect(screen.getByText("4,202 걸음")).toBeInTheDocument();
        fireEvent.click(screen.getByRole("link", { name: "대시보드" }));
        const daily = await screen.findByRole("region", { name: "날짜별 건강 기록" });
        expect(within(daily).getByText("최근 7일")).toBeInTheDocument();
        motion(9.81, 600);
        motion(11.5, 850);
        expect(within(daily).getByText(/4,203/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole("link", { name: "홈" }));
        expect(await screen.findByText("4,203 걸음")).toBeInTheDocument();
        fireEvent(window, new Event("pagehide"));

        fireEvent.click(await screen.findByRole("button", { name: "다시 저장" }));
        await waitFor(() => expect(screen.queryByRole("button", { name: "다시 저장" })).toBeNull());
        expect(save.mock.calls).toEqual([[{ date, steps: 4203 }], [{ date, steps: 4203 }]]);
    } finally {
        sessionStorage.clear();
        global.fetch = originalFetch;
        if (originalMotion) Object.defineProperty(window, "DeviceMotionEvent", originalMotion);
        else delete window.DeviceMotionEvent;
        if (originalSecureContext) Object.defineProperty(window, "isSecureContext", originalSecureContext);
        else delete window.isSecureContext;
    }
});

test("asks for sensor permission through a user gesture only when samples are missing", async () => {
    jest.useFakeTimers();
    const originalFetch = global.fetch;
    const originalMotion = Object.getOwnPropertyDescriptor(window, "DeviceMotionEvent");
    const originalSecureContext = Object.getOwnPropertyDescriptor(window, "isSecureContext");
    const date = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const requestPermission = jest.fn().mockResolvedValue("granted");
    Object.defineProperty(window, "DeviceMotionEvent", { configurable: true, value: { requestPermission } });
    Object.defineProperty(window, "isSecureContext", { configurable: true, value: true });
    global.fetch = jest.fn(async (url) => ({
        ok: true,
        json: async () => url.endsWith("/summary") ? [{ date, steps: null }] : [],
    }));
    sessionStorage.setItem("access_token", "test-token");

    const view = render(<MemoryRouter initialEntries={["/main"]}><App /></MemoryRouter>);
    try {
        await act(async () => { jest.advanceTimersByTime(5000); });
        expect(requestPermission).not.toHaveBeenCalled();
        await act(async () => { fireEvent.click(screen.getByRole("button", { name: "움직임 센서 허용" })); });
        expect(requestPermission).toHaveBeenCalledTimes(1);

        const event = new Event("devicemotion");
        Object.defineProperty(event, "accelerationIncludingGravity", { value: { x: 0, y: 0, z: 9.81 } });
        fireEvent(window, event);
        expect(screen.getByText("걸음 수 자동 측정 중")).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "움직임 센서 허용" })).not.toBeInTheDocument();
    } finally {
        view.unmount();
        sessionStorage.clear();
        global.fetch = originalFetch;
        if (originalMotion) Object.defineProperty(window, "DeviceMotionEvent", originalMotion);
        else delete window.DeviceMotionEvent;
        if (originalSecureContext) Object.defineProperty(window, "isSecureContext", originalSecureContext);
        else delete window.isSecureContext;
        jest.useRealTimers();
    }
});

test("shares the navigation across home and dashboard and shows stored metrics", async () => {
    const originalFetch = global.fetch;
    const date = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const dates = Array.from({ length: 7 }, (_, index) => ({
        date: new Date(Date.parse(date) - (6 - index) * 86_400_000).toISOString().slice(0, 10),
        steps: index === 6 ? 4200 : null,
        calories: index === 6 ? 1250 : null,
    }));
    let stepGoal = 6000;
    global.fetch = jest.fn(async (url, options) => {
        const path = decodeURIComponent(new URL(url).pathname);
        let data = [];
        if (path === "/diet/dashboard/summary") data = dates;
        if (path === "/user/recommend-calorie") data = 2100;
        if (path === "/user/step-goal") {
            if (options?.method === "PATCH") stepGoal = JSON.parse(options.body).stepGoal;
            data = { stepGoal };
        }
        if (path === "/diet/type/아침") data = [{ _id: "item", 식품명: "아침 메뉴", 식품중량: "180", calories: 1250 }];
        return { ok: true, json: async () => data };
    });
    sessionStorage.setItem("access_token", "test-token");

    try {
        render(<MemoryRouter initialEntries={["/main"]}><App /></MemoryRouter>);
        const summary = within(screen.getByRole("region", { name: "오늘의 기록" }));
        expect(await summary.findByText("1,250 kcal")).toBeInTheDocument();
        const breakfast = screen.getByRole("heading", { name: "아침식사" }).closest("article");
        const toggle = within(breakfast).getByText("1개 항목").closest("summary");
        fireEvent.click(toggle);
        expect(toggle.parentElement).toHaveAttribute("open");
        const foods = within(within(breakfast).getByRole("list"));
        expect(foods.getByText("아침 메뉴")).toBeInTheDocument();
        expect(foods.getByText("180 g")).toBeInTheDocument();
        expect(foods.getByText("1,250 kcal")).toBeInTheDocument();
        expect(foods.getByRole("button", { name: "아침 메뉴 삭제" })).toBeInTheDocument();
        expect(screen.getByText("2,100 kcal")).toBeInTheDocument();
        expect(screen.getByText(/4,200 걸음/)).toBeInTheDocument();
        expect(summary.getByText("목표 6,000 걸음")).toBeInTheDocument();
        fireEvent.click(summary.getByRole("button", { name: "목표 설정" }));
        const goalInput = summary.getByRole("spinbutton", { name: "하루 목표 걸음 수" });
        expect(goalInput).toHaveValue(6000);
        fireEvent.change(goalInput, { target: { value: "8000" } });
        fireEvent.click(summary.getByRole("button", { name: "저장" }));
        expect(await summary.findByText("목표 8,000 걸음")).toBeInTheDocument();
        expect(summary.getByRole("progressbar")).toHaveAttribute("max", "8000");
        expect(screen.getByRole("link", { name: "홈" })).toHaveAttribute("aria-current", "page");
        fireEvent.click(screen.getByRole("link", { name: "대시보드" }));
        expect(await screen.findByRole("heading", { name: "섭취 칼로리" })).toBeInTheDocument();
        expect(screen.getByRole("link", { name: "대시보드" })).toHaveAttribute("aria-current", "page");
        fireEvent.click(screen.getByRole("link", { name: "홈" }));
        expect(await screen.findByText("목표 8,000 걸음")).toBeInTheDocument();
    } finally {
        sessionStorage.clear();
        global.fetch = originalFetch;
    }
});

test("edits an existing profile with prefilled values and displays the saved result", async () => {
    const originalFetch = global.fetch;
    const profile = { userId: "test-user", height: 170, weight: 65, gender: "female", age: 23, activityLevel: 0 };
    const date = new Date(Date.now() + 9 * 3_600_000).toISOString().slice(0, 10);
    const update = jest.fn().mockResolvedValue({ ...profile, weight: 66.5, activityLevel: 2 });
    global.fetch = jest.fn(async (url, options) => {
        if (url.endsWith("/summary")) return { ok: true, json: async () => [{ date, steps: null }] };
        if (options.method === "PUT") {
            const result = await update(JSON.parse(options.body), options.headers.Authorization);
            return { ok: true, json: async () => result };
        }
        return { ok: true, json: async () => profile };
    });
    sessionStorage.setItem("access_token", "test-token");
    const view = render(<MemoryRouter initialEntries={["/myPage"]}><App /></MemoryRouter>);
    try {
        const edit = await screen.findByRole("button", { name: "프로필 수정" });
        fireEvent.click(edit);
        expect(screen.getByLabelText("활동 수준")).toHaveValue("0");
        expect(screen.getByLabelText("체중 (kg)")).toHaveValue(65);
        fireEvent.change(screen.getByLabelText("체중 (kg)"), { target: { value: "70" } });
        fireEvent.click(screen.getByRole("button", { name: "취소" }));
        expect(update).not.toHaveBeenCalled();

        fireEvent.click(edit);
        expect(screen.getByLabelText("체중 (kg)")).toHaveValue(65);
        fireEvent.change(screen.getByLabelText("체중 (kg)"), { target: { value: "66.5" } });
        fireEvent.change(screen.getByLabelText("활동 수준"), { target: { value: "2" } });
        fireEvent.click(screen.getByRole("button", { name: "저장" }));
        expect(await screen.findByText("프로필을 저장했어요.")).toBeInTheDocument();
        expect(screen.getByText("66.5 kg")).toBeInTheDocument();
        expect(screen.getByText("중간 정도의 운동")).toBeInTheDocument();
        expect(update).toHaveBeenCalledWith(
            { height: 170, weight: 66.5, gender: "female", age: 23, activityLevel: 2 },
            "Bearer test-token",
        );
    } finally {
        view.unmount();
        sessionStorage.clear();
        global.fetch = originalFetch;
    }
});

test("shows food details and preserves selected results across pages", async () => {
    const originalFetch = global.fetch;
    const date = new Date(Date.now() + 9 * 3_600_000).toISOString().slice(0, 10);
    const results = Array.from({ length: 8 }, (_, index) => ({
        _id: `food-${index + 1}`, 식품명: `토스트 ${index + 1}`, 식품중량: "180", 에너지_kcal: 200,
    }));
    global.fetch = jest.fn(async (url) => ({
        ok: true,
        json: async () => url.endsWith("/summary") ? [{ date, steps: null }] : results,
    }));
    sessionStorage.setItem("access_token", "test-token");
    const view = render(
        <MemoryRouter initialEntries={[{ pathname: "/main/addDiet", state: { type: "점심" } }]}>
            <App />
        </MemoryRouter>,
    );
    try {
        fireEvent.change(screen.getByRole("searchbox", { name: "식품 이름" }), { target: { value: "토스트" } });
        fireEvent.click(screen.getByRole("button", { name: "검색" }));
        const list = within(await screen.findByRole("region", { name: "검색 결과" }));
        expect(list.getByText("8개 식품")).toBeInTheDocument();
        const first = list.getByRole("checkbox", { name: /토스트 1/ });
        const row = within(first.closest("li"));
        expect(row.getByText("180 g")).toBeInTheDocument();
        expect(row.getByText("360 kcal")).toBeInTheDocument();
        fireEvent.click(first);
        fireEvent.click(list.getByRole("button", { name: "다음" }));
        fireEvent.click(list.getByRole("checkbox", { name: /토스트 8/ }));
        expect(list.getByRole("button", { name: "2개 식품 저장" })).toBeInTheDocument();
        fireEvent.click(list.getByRole("button", { name: "이전" }));
        expect(list.getByRole("checkbox", { name: /토스트 1/ })).toBeChecked();
    } finally {
        view.unmount();
        sessionStorage.clear();
        global.fetch = originalFetch;
    }
});
