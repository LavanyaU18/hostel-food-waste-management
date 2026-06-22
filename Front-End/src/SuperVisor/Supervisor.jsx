import React, { useState, useEffect } from "react";
import { useParams } from "react-router-dom"; // added
import api from "../services/api";
import "./SuperVisor.css";

const WeeklyMealPlanner = () => {
  const { messId } = useParams(); // added
  const [menu, setMenu] = useState({});
  const [selectedWeek, setSelectedWeek] = useState("April - Week 1");
  const [attendance, setAttendance] = useState([]);
  const days = Object.keys(menu);
  const [information, setInformation] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const fetchMenuAndAttendance = async () => {
      try {
        const response = await api.get("/menu");
        const fetchedMenu = response.data;
        
        const menuObj = {};
        fetchedMenu.forEach((item) => {
          menuObj[item.day] = item;
        });
        setMenu(menuObj);
        
        // Fetch attendance for the week to reflect previously recorded counts
        let attendanceData = [];
        try {
          const attendanceResponse = await api.get("/attendance/range?start=2026-06-01&end=2026-06-07");
          attendanceData = attendanceResponse.data;
        } catch (error) {
          console.error("Error fetching attendance:", error);
        }

        const dateMapForFetch = {
          "2026-06-01": "Monday",
          "2026-06-02": "Tuesday",
          "2026-06-03": "Wednesday",
          "2026-06-04": "Thursday",
          "2026-06-05": "Friday",
          "2026-06-06": "Saturday",
          "2026-06-07": "Sunday"
        };

        const attendanceByDay = {};
        attendanceData.forEach((record) => {
          const dayName = dateMapForFetch[record.date];
          if (dayName) {
            attendanceByDay[dayName] = {
              breakfast: record.breakfastCount !== undefined && record.breakfastCount !== null ? record.breakfastCount.toString() : "",
              lunch: record.lunchCount !== undefined && record.lunchCount !== null ? record.lunchCount.toString() : "",
              dinner: record.dinnerCount !== undefined && record.dinnerCount !== null ? record.dinnerCount.toString() : ""
            };
          }
        });

        const initialAttendance = fetchedMenu.map((item) => ({
          day: item.day,
          breakfast: attendanceByDay[item.day]?.breakfast || "",
          lunch: attendanceByDay[item.day]?.lunch || "",
          dinner: attendanceByDay[item.day]?.dinner || "",
        }));
        setAttendance(initialAttendance);
      } catch (error) {
        console.error("Error fetching menu:", error);
      }
    };

    fetchMenuAndAttendance();
  }, []);

  const handleChange = (index, mealType, value) => {
    const updated = [...attendance];
    updated[index][mealType] = value;
    setAttendance(updated);
  };

  const handleSubmit = async () => {
    // Only process rows where at least one attendance value is provided
    const rowsToSubmit = attendance.filter(
      (entry) => entry.breakfast !== "" || entry.lunch !== "" || entry.dinner !== ""
    );

    if (rowsToSubmit.length === 0) {
      alert("Please enter attendance for at least one day.");
      return;
    }

    const isFilled = rowsToSubmit.every(
      (entry) => entry.breakfast !== "" && entry.lunch !== "" && entry.dinner !== ""
    );

    if (!isFilled) {
      alert("Please enter attendance for all fields (Breakfast, Lunch, Dinner) for the days you want to submit.");
      return;
    }

    setIsSubmitting(true);
    try {
      const dateMap = {
        Monday: "2026-06-01", Tuesday: "2026-06-02", Wednesday: "2026-06-03",
        Thursday: "2026-06-04", Friday: "2026-06-05", Saturday: "2026-06-06", Sunday: "2026-06-07"
      };

      const promises = rowsToSubmit.map((entry) => 
        api.post('/attendance', {
          date: dateMap[entry.day] || new Date().toISOString().split('T')[0],
          breakfastCount: parseInt(entry.breakfast) || 0,
          lunchCount: parseInt(entry.lunch) || 0,
          dinnerCount: parseInt(entry.dinner) || 0
        })
      );
      
      await Promise.all(promises);
      alert("Attendance submitted successfully!");
    } catch (error) {
      console.error("Error submitting attendance:", error);
      alert(error.response?.data?.message || "Failed to submit attendance!");
    } finally {
      setIsSubmitting(false);
    }
  };

  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await api.get("/notices");
        setInformation(response.data);
      } catch (error) {
        console.error("Error fetching information:", error.message);
      }
    };

    fetchData();
  }, []);

  return (
    <div className="container12">
      <div className="week-header">
        <h1 className="heading12">Weekly Mess Menu & Attendance</h1>
        <select
          className="week-dropdown"
          value={selectedWeek}
          onChange={(e) => setSelectedWeek(e.target.value)}
        >
          <option>April - Week 1</option>
          <option>April - Week 2</option>
          <option>April - Week 3</option>
          <option>April - Week 4</option>
          <option>May - Week 1</option>
          <option>May - Week 2</option>
          <option>May - Week 3</option>
          <option>May - Week 4</option>
        </select>
      </div>

      <table className="attendance-table">
        <thead>
          <tr>
            <th>Day</th>
            <th>Breakfast Menu</th>
            <th>Lunch Menu</th>
            <th>Dinner Menu</th>
            <th>Breakfast Attendance</th>
            <th>Lunch Attendance</th>
            <th>Dinner Attendance</th>
          </tr>
        </thead>
        <tbody>
          {days.map((day, index) => (
            <tr key={day}>
              <td>{day}</td>
              <td>{menu[day]?.breakfast || "-"}</td>
              <td>{menu[day]?.lunch || "-"}</td>
              <td>{menu[day]?.dinner || "-"}</td>
              <td>
                <input
                  type="number"
                  value={attendance[index]?.breakfast || ""}
                  onChange={(e) =>
                    handleChange(index, "breakfast", e.target.value)
                  }
                />
              </td>
              <td>
                <input
                  type="number"
                  value={attendance[index]?.lunch || ""}
                  onChange={(e) => handleChange(index, "lunch", e.target.value)}
                />
              </td>
              <td>
                <input
                  type="number"
                  value={attendance[index]?.dinner || ""}
                  onChange={(e) =>
                    handleChange(index, "dinner", e.target.value)
                  }
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <button className="button" onClick={handleSubmit} disabled={isSubmitting}>
        {isSubmitting ? "Submitting..." : "Submit Attendance"}
      </button>

      <footer className="announcement-footer">
        <h3>📢 Official Announcement</h3>
        <div>
          {information.map((item, index) => (
            <div className="info-data" key={item._id || index}>
              <h4>{item.title}</h4>
              <p>{item.description}</p>
            </div>
          ))}
        </div>
      </footer>
    </div>
  );
};

export default WeeklyMealPlanner;
