import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "./Navbar.css";

export default function Navbar() {
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <>
      <div className="navbar">
        <h1 className="Heading">Hostel Mess Waste Management System</h1>
        <div className="navbar-menu">
          <li>
            <Link to="/">Home</Link>
          </li>
          {isAuthenticated && user && (
            <>
              <li className="navbar-user">
                <span>{user.name} ({user.role})</span>
              </li>
              <li>
                <button className="navbar-logout-btn" onClick={handleLogout}>
                  Logout
                </button>
              </li>
            </>
          )}
        </div>
      </div>
    </>
  );
}
