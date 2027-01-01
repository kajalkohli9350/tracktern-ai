import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import "./App.css";
import "./styles/app.css";
import Layout from "./components/Layout";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import Applications from "./pages/Applications";
import Match from "./pages/Match";
import Assistant from "./pages/Assistant";
import Interviews from "./pages/Interviews";
import Knowledge from "./pages/Knowledge";
import Quality from "./pages/Quality";

// Old addresses that people may have saved.
const MOVED = {
  "/add-application": "/applications",
  "/AIassistant": "/assistant",
  "/notes": "/knowledge",
  "/profile": "/knowledge",
  "/analytics": "/quality",
};

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route element={<Layout />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/applications" element={<Applications />} />
          <Route path="/applications/:id" element={<Match />} />
          <Route path="/assistant" element={<Assistant />} />
          <Route path="/interviews" element={<Interviews />} />
          <Route path="/knowledge" element={<Knowledge />} />
          <Route path="/quality" element={<Quality />} />
        </Route>
        {Object.entries(MOVED).map(([from, to]) => (
          <Route key={from} path={from} element={<Navigate to={to} replace />} />
        ))}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
