import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { SellerProvider } from "./context/Store";
import "./styles/global.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <SellerProvider>
        <App />
      </SellerProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
