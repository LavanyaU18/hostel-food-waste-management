import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "./Logincard.css"; // Import the CSS file

function LoginCard() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const { login } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();

    const trimmedUsername = username.trim();
    if (!trimmedUsername || !password) {
      setMessage("Please fill in all fields.");
      return;
    }
    if (trimmedUsername.length < 3) {
      setMessage("Username must be at least 3 characters.");
      return;
    }
    if (password.length < 6) {
      setMessage("Password must be at least 6 characters.");
      return;
    }

    setIsLoading(true);
    setMessage("");

    try {
      const user = await login(trimmedUsername, password);
      setMessage("Login successful");
      
      if (user.role === 'supervisor') {
        navigate("/SupervisorDash");
      } else if (user.role === 'warden') {
        navigate("/WardenDash");
      } else {
        navigate("/");
      }
    } catch (error) {
      if (error.response) {
        setMessage(error.response.data.message || "Invalid credentials.");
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
      <h2>Login</h2>
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="username">Username</label>
          <input
            type="text"
            id="username"
            placeholder="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
        </div>
        <div className="form-group">
          <label htmlFor="password">Password</label>
          <input
            type="password"
            id="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        <button type="submit" className="btn" disabled={isLoading}>
          {isLoading ? "Logging in..." : "Login"}
        </button>
      </form>
      <div style={{ marginTop: "15px", textAlign: "center" }}>
        <p>Don't have an account?</p>
        <Link to="/signup" style={{ color: "#012bff", fontWeight: "bold" }}>Create Account</Link>
      </div>
      {message && (
        <p
          style={{
            color: message.includes("successful") ? "green" : "red",
            marginTop: "10px",
          }}
        >
          {message}
        </p>
      )}
    </div>
  );
}

export default LoginCard;
