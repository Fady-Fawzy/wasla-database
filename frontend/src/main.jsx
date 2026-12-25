// Starts the React app and loads the global styles.
import React from "react";
import ReactDOM from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router";
import App from "./App.jsx";
import CrashPage from "./components/common/CrashPage.jsx";
import { MotionGlobalConfig } from "motion/react";
import { isPhone, subscribePhone } from "./utils/phone.js";
import { initTheme } from "./utils/theme.js";
import "./styles/motion.css";
import "./index.css";

initTheme();

// Phones: every motion/react animation lands on its last frame at once.
const matchMotionToDevice = () => { MotionGlobalConfig.skipAnimations = isPhone(); };
matchMotionToDevice();
subscribePhone(matchMotionToDevice);

const router = createBrowserRouter([{ path: "*", element: <App />, errorElement: <CrashPage /> }]);

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>
);
