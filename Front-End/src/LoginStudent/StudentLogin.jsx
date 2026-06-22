import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "../LoginCardsup/Logincard.css"; // Reuse existing css

function StudentLogin() {
  const [rollNo, setRollNo] = useState("");
  const [message, setMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const { studentLogin } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();

    const trimmedRollNo = rollNo.trim();
    if (!trimmedRollNo) {
      setMessage("Please enter your Roll Number.");
      return;
    }
    if (trimmedRollNo.length < 3) {
      setMessage("Roll Number must be at least 3 characters.");
      return;
    }

    setIsLoading(true);
    setMessage("");
    try {
      await studentLogin(trimmedRollNo);
      setMessage("Login successful");
      navigate("/StudentDash");
    } catch (error) {
      if (error.response) {
        setMessage(error.response.data.message || "Invalid Roll Number.");
      } else if (error.request) {
        setMessage("Network error. Please check your connection.");
      } else {
        setMessage("An unexpected error occurred.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="login-card">
      <h2>Student Login</h2>
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="rollNo">Roll Number</label>
          <input
            type="text"
            id="rollNo"
            placeholder="Enter your Roll Number"
            value={rollNo}
            onChange={(e) => setRollNo(e.target.value)}
            required
          />
        </div>
        <button type="submit" className="btn" disabled={isLoading}>
          {isLoading ? "Logging in..." : "Login"}
        </button>
      </form>
      {message && (
        <p style={{ color: message.includes("successful") ? "green" : "red", marginTop: "10px", textAlign: "center" }}>
          {message}
        </p>
      )}
    </div>
  );
}

export default StudentLogin;
