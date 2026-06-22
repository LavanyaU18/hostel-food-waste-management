import React, { useState, useEffect } from "react";
import { Bar, Line, Doughnut } from "react-chartjs-2";
import api from "../services/api";
import "./Warden.css";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
);

const WardenDashboard = () => {
  // Analytics State
  const [summary, setSummary] = useState(null);
  const [wasteData, setWasteData] = useState(null);
  const [trends, setTrends] = useState([]);
  const [popularity, setPopularity] = useState({ mostPopular: [], leastPopular: [], allItems: [] });
  const [hostelWise, setHostelWise] = useState([]);
  const [wasteTrend, setWasteTrend] = useState([]);

  // Admin Tools State
  const [menu, setMenu] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  
  // Notice Form State
  const [officialInfo, setOfficialInfo] = useState("");
  const [noticeTitle, setNoticeTitle] = useState("");
  const [editingNotice, setEditingNotice] = useState(null);

  // Student Management State
  const [students, setStudents] = useState([]);
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadResult, setUploadResult] = useState(null);

  // Supervisor Form State
  const [supervisorForm, setSupervisorForm] = useState({ name: "", username: "", password: "", hostel: "" });

  // Settings State
  const [deadlines, setDeadlines] = useState({ breakfastDeadline: "", lunchDeadline: "", dinnerDeadline: "" });

  // Loading States
  const [isMenuUpdating, setIsMenuUpdating] = useState(false);
  const [isNoticeSaving, setIsNoticeSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isSupervisorCreating, setIsSupervisorCreating] = useState(false);
  const [isSavingDeadlines, setIsSavingDeadlines] = useState(false);

  // Fetch all dashboard data
  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const today = new Date().toISOString().split('T')[0];
        const [
          summaryRes,
          wasteRes,
          trendsRes,
          popRes,
          hostelRes,
          wasteTrendRes,
          menuRes,
          noticeRes,
          studentRes,
          settingsRes
        ] = await Promise.all([
          api.get("/analytics/dashboard"),
          api.get(`/analytics/waste/${today}`), // Today's waste
          api.get("/analytics/trends"),
          api.get("/analytics/meal-popularity"),
          api.get("/analytics/hostel-wise"),
          api.get("/analytics/waste-trend"),
          api.get("/menu"),
          api.get("/notices"),
          api.get("/upload/students").catch(() => ({ data: [] })), // Catch in case no students yet
          api.get("/settings")
        ]);

        setSummary(summaryRes.data);
        setWasteData(wasteRes.data);
        setTrends(trendsRes.data.trends || []);
        setPopularity(popRes.data);
        setHostelWise(hostelRes.data);
        setWasteTrend(wasteTrendRes.data);
        setMenu(menuRes.data);
        setAnnouncements(noticeRes.data);
        setStudents(studentRes.data.students || []);
        setDeadlines(settingsRes.data);
      } catch (error) {
        console.error("Error fetching warden dashboard data:", error);
      }
    };

    fetchDashboardData();
  }, []);

  // Menu Handlers
  const handleMenuChange = (day, meal, e) => {
    const newMenu = menu.map((item) =>
      item.day === day ? { ...item, [meal]: e.target.value } : item
    );
    setMenu(newMenu);
  };

  const handleUpdateMenu = async () => {
    setIsMenuUpdating(true);
    try {
      await api.put("/menu", { menu: menu });
      alert("Menu updated successfully!");
    } catch (error) {
      console.error("Error updating menu:", error);
      alert(error.response?.data?.message || "Failed to update menu.");
    } finally {
      setIsMenuUpdating(false);
    }
  };

  // Notice Handlers
  const fetchAnnouncements = async () => {
    try {
      const response = await api.get("/notices");
      setAnnouncements(response.data);
    } catch (error) {
      console.error("Error fetching announcements:", error);
    }
  };

  const handleSaveOfficialInfo = async () => {
    const trimmedInfo = officialInfo.trim();
    const trimmedTitle = noticeTitle.trim();
    if (!trimmedInfo || !trimmedTitle) {
      alert("Please enter both title and description.");
      return;
    }

    setIsNoticeSaving(true);
    try {
      if (editingNotice) {
        await api.put(`/notices/${editingNotice}`, {
          title: trimmedTitle,
          description: trimmedInfo,
        });
        alert("Notice updated successfully!");
      } else {
        await api.post("/notices", {
          title: trimmedTitle,
          description: trimmedInfo,
        });
        alert("Notice created successfully!");
      }
      setOfficialInfo("");
      setNoticeTitle("");
      setEditingNotice(null);
      fetchAnnouncements();
    } catch (error) {
      console.error("Error saving official information:", error);
      alert(error.response?.data?.message || "Failed to save information.");
    } finally {
      setIsNoticeSaving(false);
    }
  };

  const handleEditNotice = (item) => {
    setEditingNotice(item._id);
    setNoticeTitle(item.title);
    setOfficialInfo(item.description);
    // scroll to form
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
  };

  const handleDeleteAnnouncement = async (id) => {
    if (!window.confirm("Are you sure you want to delete this announcement?")) return;
    try {
      await api.delete(`/notices/${id}`);
      fetchAnnouncements();
      alert("Announcement deleted!");
    } catch (error) {
      console.error("Error deleting announcement:", error);
    }
  };

  // Student Upload Handlers
  const handleFileUpload = async (e) => {
    e.preventDefault();
    if (!uploadFile) return alert("Please select a file first");
    
    setIsUploading(true);
    const formData = new FormData();
    formData.append("file", uploadFile);

    try {
      const response = await api.post("/upload/students", formData, {
        headers: { "Content-Type": "multipart/form-data" }
      });
      setUploadResult(response.data);
      const studentRes = await api.get("/upload/students");
      setStudents(studentRes.data.students || []);
      alert("Students uploaded successfully");
    } catch (error) {
      console.error("Upload error", error);
      alert(error.response?.data?.message || "Error uploading students");
    } finally {
      setIsUploading(false);
    }
  };

  // Supervisor Form Handlers
  const handleSupervisorSubmit = async (e) => {
    e.preventDefault();

    const trimmedName = supervisorForm.name.trim();
    const trimmedUsername = supervisorForm.username.trim();
    const trimmedPassword = supervisorForm.password;
    const trimmedHostel = supervisorForm.hostel.trim();

    if (!trimmedName || !trimmedUsername || !trimmedPassword || !trimmedHostel) {
      return alert("All supervisor fields are required.");
    }
    if (trimmedUsername.length < 3) return alert("Username must be at least 3 characters.");
    if (trimmedPassword.length < 6) return alert("Password must be at least 6 characters.");

    setIsSupervisorCreating(true);
    try {
      await api.post("/auth/register", {
        name: trimmedName,
        username: trimmedUsername,
        password: trimmedPassword,
        hostel: trimmedHostel,
        role: "supervisor"
      });
      alert("Supervisor account created successfully!");
      setSupervisorForm({ name: "", username: "", password: "", hostel: "" });
    } catch (error) {
      alert(error.response?.data?.message || "Error creating supervisor");
    } finally {
      setIsSupervisorCreating(false);
    }
  };

  // Settings Handlers
  const handleSaveDeadlines = async (e) => {
    e.preventDefault();

    if (!deadlines.breakfastDeadline || !deadlines.lunchDeadline || !deadlines.dinnerDeadline) {
      return alert("Please ensure all deadlines are filled.");
    }

    setIsSavingDeadlines(true);
    try {
      await api.put("/settings", deadlines);
      alert("Deadlines updated successfully!");
    } catch (error) {
      alert(error.response?.data?.message || "Error updating deadlines");
    } finally {
      setIsSavingDeadlines(false);
    }
  };

  // Chart Configurations
  const participationChartData = {
    labels: trends.map(t => t.date),
    datasets: [{
      label: "Participation Rate (%)",
      data: trends.map(t => t.participationRate),
      borderColor: "#4caf50",
      backgroundColor: "rgba(76, 175, 80, 0.2)",
      fill: true,
      tension: 0.4
    }]
  };

  const wasteDoughnutData = {
    labels: ["Consumed", "Wasted"],
    datasets: [{
      data: [
        100 - (wasteData?.overall?.wastePercentage || 0),
        wasteData?.overall?.wastePercentage || 0
      ],
      backgroundColor: ["#4caf50", "#e53935"],
    }]
  };

  const wasteTrendData = {
    labels: wasteTrend.map(w => w.date),
    datasets: [
      {
        label: "Confirmed",
        data: wasteTrend.map(w => w.confirmed),
        backgroundColor: "#4caf50",
      },
      {
        label: "Actual Attendance",
        data: wasteTrend.map(w => w.actual),
        backgroundColor: "#2196f3", // Blue color for clear visibility
      },
      {
        label: "Waste Percentage (%)",
        data: wasteTrend.map(w => w.wastePercentage),
        backgroundColor: "#e53935",
      }
    ]
  };

  const popularityData = {
    labels: (popularity.mostPopular || []).map(p => p.item),
    datasets: [{
      label: "Total Confirmations",
      data: (popularity.mostPopular || []).map(p => p.totalAttendance),
      backgroundColor: "#2196f3",
    }]
  };

  const hostelWiseData = {
    labels: hostelWise.map(h => h.hostel),
    datasets: [
      {
        label: "Participation Rate (%)",
        data: hostelWise.map(h => h.participationRate),
        backgroundColor: "#ff9800",
      },
      {
        label: "Waste Percentage (%)",
        data: hostelWise.map(h => h.wastePercentage || 0),
        backgroundColor: "#e53935",
      }
    ]
  };

  return (
    <div className="warden-container">
      <h2 className="warden-title">Warden Analytics Dashboard</h2>

      {/* Summary Cards */}
      <div className="summary-cards">
        <div className="summary-card">
          <h4>Total Students</h4>
          <p>{summary?.totalStudents || 0}</p>
        </div>
        <div className="summary-card">
          <h4>Today's Confirmations</h4>
          <p>{summary?.todayConfirmations || 0}</p>
        </div>
        <div className="summary-card">
          <h4>Overall Waste (Today)</h4>
          <p style={{ color: (summary?.wastePercentage || 0) > 20 ? '#e53935' : '#4caf50' }}>
            {summary?.wastePercentage || 0}%
          </p>
        </div>
        <div className="summary-card">
          <h4>Most Popular Meal</h4>
          <p style={{ fontSize: '20px' }}>{summary?.mostPopularMeal || "N/A"}</p>
        </div>
      </div>

      {/* Analytics Charts Grid */}
      <div className="charts-grid">
        <div className="chart-box">
          <h3>Participation Trends (Last 14 Days)</h3>
          <Line data={participationChartData} options={{ responsive: true }} />
        </div>
        <div className="chart-box">
          <h3>Today's Waste Analysis</h3>
          <div style={{ maxWidth: '300px', margin: '0 auto' }}>
            <Doughnut data={wasteDoughnutData} options={{ responsive: true }} />
          </div>
        </div>
        <div className="chart-box">
          <h3>Waste Trend (Last 14 Days)</h3>
          <Bar data={wasteTrendData} options={{ responsive: true }} />
        </div>
        <div className="chart-box">
          <h3>Hostel-wise Status (Last 7 Days)</h3>
          <Bar data={hostelWiseData} options={{ responsive: true }} />
        </div>
        <div className="chart-box">
          <h3>Top 5 Most Popular Meals (30 Days)</h3>
          <Bar data={popularityData} options={{ responsive: true }} />
        </div>
      </div>

      <hr style={{ margin: '50px 0', borderColor: '#ddd' }} />

      <h2 className="warden-title">Warden Admin Tools</h2>
      
      <div className="admin-grid">
        
        {/* Supervisor Creation Form */}
        <div className="admin-card">
          <h3>Create Supervisor Account</h3>
          <form className="admin-form" onSubmit={handleSupervisorSubmit}>
            <input 
              type="text" 
              placeholder="Full Name" 
              value={supervisorForm.name} 
              onChange={e => setSupervisorForm({...supervisorForm, name: e.target.value})} 
              required 
            />
            <input 
              type="text" 
              placeholder="Username" 
              value={supervisorForm.username} 
              onChange={e => setSupervisorForm({...supervisorForm, username: e.target.value})} 
              required 
            />
            <input 
              type="password" 
              placeholder="Password" 
              value={supervisorForm.password} 
              onChange={e => setSupervisorForm({...supervisorForm, password: e.target.value})} 
              required 
            />
            <input 
              type="text" 
              placeholder="Hostel / Mess Name" 
              value={supervisorForm.hostel} 
              onChange={e => setSupervisorForm({...supervisorForm, hostel: e.target.value})} 
              required 
            />
            <button type="submit" className="admin-btn" disabled={isSupervisorCreating}>
              {isSupervisorCreating ? "Creating..." : "Create Supervisor"}
            </button>
          </form>
        </div>

        {/* Settings Form */}
        <div className="admin-card">
          <h3>Meal Confirmation Deadlines</h3>
          <form className="admin-form" onSubmit={handleSaveDeadlines}>
            <label>Breakfast Cutoff (HH:MM)</label>
            <input 
              type="time" 
              value={deadlines.breakfastDeadline || ""} 
              onChange={e => setDeadlines({...deadlines, breakfastDeadline: e.target.value})} 
              required 
            />
            <label>Lunch Cutoff (HH:MM)</label>
            <input 
              type="time" 
              value={deadlines.lunchDeadline || ""} 
              onChange={e => setDeadlines({...deadlines, lunchDeadline: e.target.value})} 
              required 
            />
            <label>Dinner Cutoff (HH:MM)</label>
            <input 
              type="time" 
              value={deadlines.dinnerDeadline || ""} 
              onChange={e => setDeadlines({...deadlines, dinnerDeadline: e.target.value})} 
              required 
            />
            <button type="submit" className="admin-btn" disabled={isSavingDeadlines}>
              {isSavingDeadlines ? "Saving..." : "Save Deadlines"}
            </button>
          </form>
        </div>

        {/* Student Management */}
        <div className="admin-card" style={{ gridColumn: '1 / -1' }}>
          <h3>Student Management</h3>
          <div style={{ display: 'flex', gap: '20px', alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: '300px' }}>
              <h4>Upload Students (CSV/Excel)</h4>
              <form className="admin-form" onSubmit={handleFileUpload}>
                <input 
                  type="file" 
                  accept=".csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel" 
                  onChange={e => setUploadFile(e.target.files[0])} 
                />
                <button type="submit" className="admin-btn" disabled={isUploading}>
                  {isUploading ? "Uploading..." : "Upload File"}
                </button>
              </form>
              {uploadResult && (
                <div style={{ marginTop: '15px', padding: '10px', background: '#e8f5e9', borderRadius: '4px' }}>
                  <strong>Upload Result:</strong>
                  <p>Inserted: {uploadResult.inserted}</p>
                  <p>Updated: {uploadResult.updated}</p>
                  {uploadResult.errors?.length > 0 && (
                    <p style={{ color: 'red' }}>Errors: {uploadResult.errors.length}</p>
                  )}
                </div>
              )}
            </div>

            <div style={{ flex: 2, minWidth: '300px', maxHeight: '300px', overflowY: 'auto' }}>
              <h4>Registered Students ({students.length})</h4>
              <table className="menu-table" style={{ width: '100%' }}>
                <thead>
                  <tr>
                    <th>Roll No</th>
                    <th>Name</th>
                    <th>Hostel</th>
                  </tr>
                </thead>
                <tbody>
                  {students.slice(0, 50).map(s => (
                    <tr key={s._id}>
                      <td>{s.rollNo}</td>
                      <td>{s.name}</td>
                      <td>{s.hostel}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {students.length > 50 && <p style={{ textAlign: 'center', marginTop: '10px' }}>Showing top 50 rows</p>}
            </div>
          </div>
        </div>

      </div>

      <hr style={{ margin: '50px 0', borderColor: '#ddd' }} />

      {/* Menu Section */}
      <div className="menu-container">
        <h3>Modify Weekly Menu</h3>
        <table className="menu-table">
          <thead>
            <tr>
              <th>Day</th>
              <th>Breakfast</th>
              <th>Lunch</th>
              <th>Dinner</th>
            </tr>
          </thead>
          <tbody>
            {menu.map((item) => (
              <tr key={item.day}>
                <td>{item.day}</td>
                <td>
                  <input
                    type="text"
                    value={item.breakfast}
                    onChange={(e) => handleMenuChange(item.day, "breakfast", e)}
                  />
                </td>
                <td>
                  <input
                    type="text"
                    value={item.lunch}
                    onChange={(e) => handleMenuChange(item.day, "lunch", e)}
                  />
                </td>
                <td>
                  <input
                    type="text"
                    value={item.dinner}
                    onChange={(e) => handleMenuChange(item.day, "dinner", e)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div style={{ marginTop: "20px", textAlign: "center" }}>
          <button className="admin-btn" onClick={handleUpdateMenu} disabled={isMenuUpdating}>
            {isMenuUpdating ? "Updating..." : "Update Menu"}
          </button>
        </div>
      </div>

      <hr style={{ margin: '50px 0', borderColor: '#ddd' }} />

      {/* Official Information Section */}
      <div className="official-info-container">
        <h3>Manage Official Announcements</h3>
        <div className="admin-card" style={{ maxWidth: '600px', margin: '0 auto 30px' }}>
          <h4 style={{ marginTop: 0 }}>{editingNotice ? "Edit Notice" : "Create New Notice"}</h4>
          <input 
            type="text" 
            className="official-info-textbox" 
            placeholder="Notice Title" 
            value={noticeTitle}
            onChange={e => setNoticeTitle(e.target.value)}
            style={{ width: '100%', padding: '10px', marginBottom: '10px', border: '1px solid #ddd', borderRadius: '4px' }}
          />
          <textarea
            className="official-info-textbox"
            value={officialInfo}
            onChange={(e) => setOfficialInfo(e.target.value)}
            placeholder="Enter official information description here"
            style={{ width: "100%", height: "100px", padding: "10px", display: "block", border: "1px solid #ddd", borderRadius: "4px" }}
          ></textarea>
          
          <div style={{ marginTop: "20px", display: 'flex', gap: '10px', justifyContent: 'center' }}>
            <button className="admin-btn" onClick={handleSaveOfficialInfo} disabled={isNoticeSaving}>
              {isNoticeSaving 
                ? "Saving..." 
                : editingNotice ? "Update Notice" : "Publish Notice"}
            </button>
            {editingNotice && (
              <button 
                className="admin-btn" 
                style={{ background: '#757575' }} 
                onClick={() => { setEditingNotice(null); setNoticeTitle(""); setOfficialInfo(""); }}
              >
                Cancel Edit
              </button>
            )}
          </div>
        </div>

        {/* Posted Announcements List with Delete/Edit */}
        <h4 style={{ textAlign: "center" }}>Posted Announcements</h4>
        {announcements.length === 0 ? (
          <p style={{ color: "#999", textAlign: "center" }}>No announcements yet.</p>
        ) : (
          <ul style={{ listStyle: "none", padding: 0, maxWidth: "800px", margin: "0 auto" }}>
            {announcements.map((item) => (
              <li
                key={item._id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "15px",
                  margin: "10px 0",
                  backgroundColor: "#f9f9f9",
                  borderRadius: "8px",
                  border: "1px solid #ddd",
                }}
              >
                <div>
                  <strong style={{ display: 'block', marginBottom: '5px' }}>{item.title}</strong>
                  <p style={{ margin: "0", color: '#555' }}>{item.description}</p>
                </div>
                <div style={{ display: 'flex', gap: '10px' }}>
                  <button
                    onClick={() => handleEditNotice(item)}
                    style={{
                      backgroundColor: "#2196f3",
                      color: "white",
                      border: "none",
                      padding: "8px 16px",
                      borderRadius: "4px",
                      cursor: "pointer",
                    }}
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDeleteAnnouncement(item._id)}
                    style={{
                      backgroundColor: "#e53935",
                      color: "white",
                      border: "none",
                      padding: "8px 16px",
                      borderRadius: "4px",
                      cursor: "pointer",
                    }}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default WardenDashboard;
