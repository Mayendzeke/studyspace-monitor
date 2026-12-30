import React from "react";
import ReactDOM from "react-dom/client";
import CareersPage from "./CareersPage";
import "./careers.css";

const root = document.getElementById("root");
if (!root) throw new Error("The Careers page root element is missing.");
ReactDOM.createRoot(root).render(
  <React.StrictMode><CareersPage /></React.StrictMode>,
);
