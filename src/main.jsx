import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./app/App.jsx";
import { StoreProvider } from "./state/store.jsx";
import "./shared/styles/index.css";
import "./features/landing/landing.css";
import "./shared/styles/shell.css";
import "./shared/styles/auth.css";
import "./shared/styles/portal.css";
import "./shared/styles/workshop.css";
import "./shared/styles/customer-commerce.css";
import "./shared/styles/compare.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <StoreProvider>
        <App />
      </StoreProvider>
    </BrowserRouter>
  </React.StrictMode>
);
