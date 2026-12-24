import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "leaflet/dist/leaflet.css";
import "@/styles/globals.css";
import App from "./App";
import MapFocusProvider from "@/components/map/MapFocusProvider";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <MapFocusProvider>
        <App />
      </MapFocusProvider>
    </BrowserRouter>
  </StrictMode>,
);
