import React, { useState, useEffect } from "react";
import "./Home.css";
import MessWasteManagementInfo from "../MessWasteManagementInfo/MessWasteManagementInfo";
import { Link } from "react-router-dom";
import api from "../services/api";

export default function Home() {
  const [menu, setMenu] = useState([]);
  const [information, setInformation] = useState([]);

  useEffect(() => {
    const fetchMenuData = async () => {
      try {
        const response = await api.get("/menu");
        setMenu(response.data);
      } catch (error) {
        console.error("Error fetching menu:", error);
      }
    };

    fetchMenuData();
  }, []);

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
    <>
      <MessWasteManagementInfo />

      <div className="button-home">
        <Link to="/student-login">
          <button className="but-home">Student</button>
        </Link>
        <Link to="/supervisor">
          <button className="but-home">Mess Supervisor</button>
        </Link>
        <Link to="/warden">
          <button className="but-home">Warden</button>
        </Link>
      </div>

      <div className="off">
        <h1>Official Information</h1>

        {information.map((item, index) => (
          <div className="info-data" key={item._id || index}>
            <h3>{item.title}</h3>
            <p>{item.description}</p>
          </div>
        ))}

        <h3 style={{ textAlign: "center", marginTop: "20px" }}>Weekly Menu</h3>
        <div className="menu-table-container">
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
              {Array.isArray(menu) ? menu.map((meals) => (
                <tr key={meals.day}>
                  <td>{meals.day}</td>
                  <td>{meals.breakfast}</td>
                  <td>{meals.lunch}</td>
                  <td>{meals.dinner}</td>
                </tr>
              )) : null}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
