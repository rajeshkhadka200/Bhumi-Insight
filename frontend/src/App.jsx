import { Route, Routes } from "react-router-dom";
import MapPage from "@/pages/MapPage";
import Dashboard from "@/pages/Dashboard";
import ComingSoonPage from "@/pages/ComingSoonPage";
import NotFound from "@/pages/NotFound";
import { NAV_ITEMS } from "@/content/navigation";

const upcoming = NAV_ITEMS.filter((item) => !item.ready);

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<MapPage />} />
      <Route path="/dashboard" element={<Dashboard />} />
      {upcoming.map(({ href, label, icon, description }) => (
        <Route
          key={href}
          path={href}
          element={<ComingSoonPage title={label} icon={icon} description={description} />}
        />
      ))}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
