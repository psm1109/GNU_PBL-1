import { Routes, Route } from "react-router-dom";
import SignIn from "./pages/SignIn/SignIn";
import SignUp from "./pages/SignUp/SignUp";
import Main from "./pages/Main/Main";
import AddDiet from "./pages/AddDiet/AddDiet";
import CreateUserProfile from "./pages/CreateUserProfile/CreateUserProfile";
import MyPage from "./pages/MyPage/MyPage";
import Dashboard from "./pages/Dashboard/Dashboard";
import { StepTrackerRoute } from "./steps/StepTracker";

function App() {
    return (
        <Routes>
            <Route path="/" element={<SignIn />} />
            <Route path="/signUp" element={<SignUp />} />
            <Route path="/createUserProfile" element={<CreateUserProfile />} />
            <Route element={<StepTrackerRoute />}>
                <Route path="/main" element={<Main />} />
                <Route path="/main/addDiet" element={<AddDiet />} />
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/myPage" element={<MyPage />} />
            </Route>
        </Routes>
    );
}

export default App;
