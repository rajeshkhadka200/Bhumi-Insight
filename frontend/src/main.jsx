import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "leaflet/dist/leaflet.css";
import "@/styles/globals.css";
import App from "./App";
import MapFocusProvider from "@/components/map/MapFocusProvider";
import LanguageProvider from "@/i18n/LanguageProvider";
import { TooltipProvider } from "@/components/ui/shadcn/tooltip";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <LanguageProvider>
        <TooltipProvider delayDuration={150}>
          <MapFocusProvider>
            <App />
          </MapFocusProvider>
        </TooltipProvider>
      </LanguageProvider>
    </BrowserRouter>
  </StrictMode>,
);
