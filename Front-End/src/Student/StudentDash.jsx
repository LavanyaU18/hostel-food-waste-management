import React, { useState, useEffect } from "react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import "./StudentDash.css";

export default function StudentDash() {
  const { user } = useAuth();
  
  const [todayMenu, setTodayMenu] = useState(null);
  const [weeklyMenu, setWeeklyMenu] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  
  const [confirmations, setConfirmations] = useState({ breakfast: false, lunch: false, dinner: false });
  const [deadlines, setDeadlines] = useState({ breakfast: "", lunch: "", dinner: "" });
  const [deadlinesPassed, setDeadlinesPassed] = useState({ breakfast: false, lunch: false, dinner: false });
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchData = async () => {
    try {
      const [menuRes, todayRes, noticeRes, confirmRes] = await Promise.all([
        api.get("/menu"),
        api.get("/menu/today"),
        api.get("/notices"),
        api.get("/confirmations/my")
      ]);

      setWeeklyMenu(menuRes.data);
      setTodayMenu(todayRes.data);
      setAnnouncements(noticeRes.data);
      
      const confirmData = confirmRes.data;
      setConfirmations(confirmData.confirmation);
      setDeadlines(confirmData.deadlines);
      setDeadlinesPassed(confirmData.deadlinesPassed);
    } catch (error) {
      console.error("Error fetching data:", error);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleToggle = (meal) => {
    if (deadlinesPassed[meal]) return;
    setConfirmations(prev => ({ ...prev, [meal]: !prev[meal] }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await api.post("/confirmations", {
        breakfast: confirmations.breakfast,
        lunch: confirmations.lunch,
        dinner: confirmations.dinner
      });
      setMessage("Meal confirmations saved successfully!");
      setTimeout(() => setMessage(""), 3000);
      fetchData(); // Refresh to get updated status
    } catch (error) {
      if (error.response) {
        setMessage(error.response.data.message || "Failed to save confirmations.");
      } else if (error.request) {
        setMessage("Network error. Please check your connection.");
      } else {
        setMessage("An unexpected error occurred.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="student-container">
      <h2 className="student-title">Welcome, {user?.name || "Student"}!</h2>
      
      {/* My Confirmation Status */}
      <div className="section-card">
        <h3 className="section-title">My Confirmation Status (Today)</h3>
        <div className="status-grid">
          <div className={`status-card ${confirmations.breakfast ? 'status-confirmed' : 'status-unconfirmed'}`}>
            Breakfast: {confirmations.breakfast ? 'Confirmed' : 'Not Confirmed'}
          </div>
          <div className={`status-card ${confirmations.lunch ? 'status-confirmed' : 'status-unconfirmed'}`}>
            Lunch: {confirmations.lunch ? 'Confirmed' : 'Not Confirmed'}
          </div>
          <div className={`status-card ${confirmations.dinner ? 'status-confirmed' : 'status-unconfirmed'}`}>
            Dinner: {confirmations.dinner ? 'Confirmed' : 'Not Confirmed'}
          </div>
        </div>
      </div>

      {/* Meal Confirmation Module */}
      <div className="section-card">
        <h3 className="section-title">Confirm Your Meals</h3>
        <form className="confirm-form" onSubmit={handleSubmit}>
          {['breakfast', 'lunch', 'dinner'].map((meal) => (
            <div className="toggle-row" key={meal}>
              <div>
                <div className="toggle-label" style={{ textTransform: 'capitalize' }}>
                  {meal}
                </div>
                <span className="deadline-text">
                  Deadline: {deadlines[meal]} 
                  {deadlinesPassed[meal] ? 
                    <span className="status-passed"> (Passed)</span> : 
                    <span className="status-active"> (Active)</span>
                  }
                </span>
              </div>
              <label className="toggle-switch">
                <input 
                  type="checkbox" 
                  checked={confirmations[meal]} 
                  onChange={() => handleToggle(meal)}
                  disabled={deadlinesPassed[meal]}
                />
                <span className="slider"></span>
              </label>
            </div>
          ))}
          <button type="submit" className="submit-btn" disabled={isSubmitting}>
            {isSubmitting ? "Saving..." : "Save Confirmation"}
          </button>
          {message && <p style={{ color: message.includes("success") ? "green" : "red" }}>{message}</p>}
        </form>
      </div>

      {/* Today's Menu */}
      <div className="section-card">
        <h3 className="section-title">Today's Menu ({todayMenu?.day})</h3>
        {todayMenu && (
          <div className="menu-grid">
            <div className="meal-card">
              <h4>Breakfast</h4>
              <p>{todayMenu.breakfast}</p>
            </div>
            <div className="meal-card">
              <h4>Lunch</h4>
              <p>{todayMenu.lunch}</p>
            </div>
            <div className="meal-card">
              <h4>Dinner</h4>
              <p>{todayMenu.dinner}</p>
            </div>
          </div>
        )}
      </div>

      {/* Announcements */}
      <div className="section-card">
        <h3 className="section-title">Official Announcements</h3>
        {announcements.length === 0 ? (
          <p>No announcements today.</p>
        ) : (
          <div className="announcement-list">
            {announcements.map((item) => (
              <div className="announcement-item" key={item._id}>
                <h4>{item.title}</h4>
                <p>{item.description}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Weekly Menu */}
      <div className="section-card">
        <h3 className="section-title">Weekly Menu</h3>
        <div style={{ overflowX: 'auto' }}>
          <table className="menu-table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'center' }}>
            <thead>
              <tr style={{ background: '#667eea', color: 'white' }}>
                <th style={{ padding: '10px' }}>Day</th>
                <th style={{ padding: '10px' }}>Breakfast</th>
                <th style={{ padding: '10px' }}>Lunch</th>
                <th style={{ padding: '10px' }}>Dinner</th>
              </tr>
            </thead>
            <tbody>
              {weeklyMenu.map((item) => (
                <tr key={item.day} style={{ borderBottom: '1px solid #ddd' }}>
                  <td style={{ padding: '10px' }}>{item.day}</td>
                  <td style={{ padding: '10px' }}>{item.breakfast}</td>
                  <td style={{ padding: '10px' }}>{item.lunch}</td>
                  <td style={{ padding: '10px' }}>{item.dinner}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}
