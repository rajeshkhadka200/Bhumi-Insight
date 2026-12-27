import { Route, Routes } from "react-router-dom";
import MapPage from "@/pages/MapPage";
import Dashboard from "@/pages/Dashboard";
import MyAnalyses from "@/pages/MyAnalyses";
import NotFound from "@/pages/NotFound";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<MapPage />} />
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/analyses" element={<MyAnalyses />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
