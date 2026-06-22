import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import "./Signup.css";

const Signup = () => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("supervisor");
  const [message, setMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();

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
      const response = await api.post("/auth/register", {
        username: trimmedUsername,
        password,
        role,
      });
      setMessage(response.data.message);
      setTimeout(() => {
        // Navigate to the appropriate login page after signup
        navigate(role === "supervisor" ? "/supervisor" : "/warden");
      }, 1500);
    } catch (error) {
      if (error.response) {
        setMessage(error.response.data.message || "Signup failed");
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
      <h2>Create Account</h2>
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label>Username</label>
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
        </div>
        <div className="form-group">
          <label>Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        <div className="form-group">
          <label>Role</label>
          <select value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="supervisor">Mess Supervisor</option>
            <option value="warden">Warden</option>
          </select>
        </div>
        <button type="submit" className="btn" disabled={isLoading}>
          {isLoading ? "Signing Up..." : "Sign Up"}
        </button>
      </form>
      {message && <p className="message">{message}</p>}
    </div>
  );
};

export default Signup;
