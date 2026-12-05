import { createContext, useContext, useEffect, useRef, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { apiBaseUrl } from "../utils/api";

const StepTrackerContext = createContext(null);
const syncInterval = 5000;
const gravity = 9.81;
const stepThreshold = 1.2;
const resetThreshold = 0.45;
const minimumStepInterval = 280;

function koreanDate() {
    return new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function readAcceleration(event) {
    const vector = event.accelerationIncludingGravity;
    if (vector && [vector.x, vector.y, vector.z].every(Number.isFinite)) {
        return Math.hypot(vector.x, vector.y, vector.z) - gravity;
    }
    const linear = event.acceleration;
    if (linear && [linear.x, linear.y, linear.z].every(Number.isFinite)) {
        return Math.hypot(linear.x, linear.y, linear.z);
    }
    return null;
}

function Tracker({ token }) {
    const [today, setToday] = useState(() => ({ date: koreanDate(), steps: null }));
    const [sensor, setSensor] = useState("");
    const [starting, setStarting] = useState(false);
    const [loadFailed, setLoadFailed] = useState(false);
    const [saveFailed, setSaveFailed] = useState(false);
    const actions = useRef(null);

    useEffect(() => {
        const controller = new AbortController();
        const headers = { Authorization: `Bearer ${token}` };
        const MotionEvent = window.isSecureContext && window.DeviceMotionEvent;
        const needsPermission = typeof MotionEvent?.requestPermission === "function";
        const pending = new Set();
        let hasSamples = false;
        let permissionGranted = false;
        let noDataTimer;
        let record;
        let readyForStep = false;
        let lastStepAt = -Infinity;

        async function flushRecord(entry) {
            if (entry.saving) {
                if (await entry.saving) await flushRecord(entry);
                return;
            }
            if (entry.steps == null || entry.steps === entry.savedSteps) return;
            const { date, steps } = entry;
            entry.saving = (async () => {
                try {
                    const response = await fetch(`${apiBaseUrl}/diet/dashboard/steps`, {
                        method: "PUT",
                        headers: { ...headers, "Content-Type": "application/json" },
                        body: JSON.stringify({ date, steps }),
                        keepalive: true,
                    });
                    if (!response.ok) throw new Error();
                    entry.savedSteps = steps;
                    if (entry.steps === entry.savedSteps) pending.delete(entry);
                    if (!controller.signal.aborted) setSaveFailed(false);
                    return true;
                } catch {
                    if (!controller.signal.aborted) setSaveFailed(true);
                    return false;
                }
            })();
            const saving = entry.saving;
            await saving;
            entry.saving = null;
        }

        function flush() {
            pending.forEach(flushRecord);
        }

        async function loadToday(date = koreanDate()) {
            if (record?.date !== date) {
                if (record) flush();
                record = { date, steps: null, savedSteps: null, loaded: false, loading: false };
                readyForStep = false;
                lastStepAt = -Infinity;
                setToday({ date, steps: null });
            }
            const entry = record;
            if (entry.loaded || entry.loading) return;
            entry.loading = true;
            try {
                const response = await fetch(`${apiBaseUrl}/diet/dashboard/summary`, { headers, signal: controller.signal });
                if (!response.ok) throw new Error();
                const entries = await response.json();
                if (controller.signal.aborted || entry !== record) return;
                const saved = Array.isArray(entries) && entries.find((day) => day.date === date);
                if (!saved) throw new Error();
                entry.steps = entry.savedSteps = saved.steps ?? null;
                entry.loaded = true;
                setToday({ date, steps: entry.steps });
                setLoadFailed(false);
            } catch {
                if (!controller.signal.aborted && entry === record) setLoadFailed(true);
            } finally {
                entry.loading = false;
            }
        }

        function waitForSensor() {
            window.clearTimeout(noDataTimer);
            if (!MotionEvent || hasSamples || document.hidden) return;
            noDataTimer = window.setTimeout(() => {
                setSensor(needsPermission && !permissionGranted ? "permission" : "unavailable");
            }, syncInterval);
        }

        function handleMotion(event) {
            if (document.hidden) return;
            const acceleration = readAcceleration(event);
            if (acceleration === null) return;
            if (!hasSamples) {
                hasSamples = true;
                window.clearTimeout(noDataTimer);
                setSensor("active");
            }
            const date = koreanDate();
            if (record?.date !== date) loadToday(date);
            if (!record?.loaded) return;
            if (acceleration <= resetThreshold) readyForStep = true;
            if (acceleration < stepThreshold || !readyForStep) return;
            readyForStep = false;
            if (event.timeStamp - lastStepAt < minimumStepInterval) return;
            lastStepAt = event.timeStamp;
            record.steps = (record.steps ?? 0) + 1;
            pending.add(record);
            setToday({ date, steps: record.steps });
        }

        function handleVisibility() {
            readyForStep = false;
            if (document.hidden) flush();
            else loadToday();
            waitForSensor();
        }

        actions.current = {
            flush,
            async requestPermission() {
                setStarting(true);
                try {
                    permissionGranted = await MotionEvent.requestPermission() === "granted";
                } catch {
                    permissionGranted = false;
                } finally {
                    if (!controller.signal.aborted) {
                        setStarting(false);
                        setSensor(hasSamples ? "active" : permissionGranted ? "" : "denied");
                        if (permissionGranted) waitForSensor();
                    }
                }
            },
        };
        loadToday();
        waitForSensor();
        if (MotionEvent) window.addEventListener("devicemotion", handleMotion);
        window.addEventListener("pagehide", flush);
        document.addEventListener("visibilitychange", handleVisibility);
        const timer = window.setInterval(() => {
            if (!document.hidden) loadToday();
            flush();
        }, syncInterval);
        return () => {
            controller.abort();
            window.removeEventListener("devicemotion", handleMotion);
            window.removeEventListener("pagehide", flush);
            document.removeEventListener("visibilitychange", handleVisibility);
            window.clearTimeout(noDataTimer);
            window.clearInterval(timer);
            flush();
        };
    }, [token]);

    return (
        <StepTrackerContext.Provider value={{
            ...today, sensor, starting, loadFailed, saveFailed,
            requestPermission: () => actions.current.requestPermission(),
            retrySave: () => actions.current.flush(),
        }}>
            <Outlet />
        </StepTrackerContext.Provider>
    );
}

export function StepTrackerRoute() {
    const token = sessionStorage.getItem("access_token");
    return token ? <Tracker key={token} token={token} /> : <Navigate to="/" replace />;
}

export function useStepTracker() {
    return useContext(StepTrackerContext);
}
