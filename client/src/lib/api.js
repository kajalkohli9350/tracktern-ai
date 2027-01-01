import axios from "axios";
import { clearSession } from "./session";

// One place for the server address and the login token.
const api = axios.create({
  baseURL: `${
    import.meta.env.VITE_API_URL ||
    (import.meta.env.DEV ? "http://localhost:5000" : "https://tracktern-ai.onrender.com")
  }/api`,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// An ended session sends the user to the login page instead of showing an empty screen.
api.interceptors.response.use(undefined, (error) => {
  if (error.response?.status === 401) {
    clearSession();
    if (window.location.pathname !== "/login") window.location.assign("/login");
  }
  return Promise.reject(error);
});

export const messageOf = (error) =>
  error.response?.data?.message ||
  (error.response
    ? "Something went wrong. Please try again."
    : "Cannot reach the server. Check that it is running, then try again.");

export default api;
