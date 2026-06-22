import { Routes, Route } from "react-router-dom";
import Home from "./Home/Home";
import Navbar from "./Navbar/Navbar";
import LoginCard from "./LoginCardsup/LoginCard";
import SuperVisor from "./SuperVisor/Supervisor";
import LoginCardwar from "./LoginCardWar/LoginCard";
import WardenDashboard from "./Warden/Warden";
import Signup from "./Signup/Signup";
import ProtectedRoute from "./components/ProtectedRoute";
import StudentLogin from "./LoginStudent/StudentLogin";
import StudentDash from "./Student/StudentDash";

function App() {
  return (
    <>
      <Navbar />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/supervisor" element={<LoginCard />} />
        <Route path="/warden" element={<LoginCardwar />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/student-login" element={<StudentLogin />} />
        <Route
          path="/StudentDash"
          element={
            <ProtectedRoute roles={["student"]}>
              <StudentDash />
            </ProtectedRoute>
          }
        />
        <Route
          path="/SupervisorDash/:messId"
          element={
            <ProtectedRoute roles={["supervisor"]}>
              <SuperVisor />
            </ProtectedRoute>
          }
        />
        <Route
          path="/SupervisorDash"
          element={
            <ProtectedRoute roles={["supervisor"]}>
              <SuperVisor />
            </ProtectedRoute>
          }
        />
        <Route
          path="/WardenDash"
          element={
            <ProtectedRoute roles={["warden"]}>
              <WardenDashboard />
            </ProtectedRoute>
          }
        />
      </Routes>
    </>
  );
}

export default App;
