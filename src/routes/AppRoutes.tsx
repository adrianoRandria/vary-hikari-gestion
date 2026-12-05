
import { Navigate, Route, Routes, useLocation } from "react-router-dom";

import Login from "../pages/Login/Login";
import Dashboard from "../pages/Dashboard/Dashboard";
import MainLayout from "../layouts/MainLayout";
import Commandes from "../pages/Commandes/Commandes";

function ComingSoon() {
  const location = useLocation();

  const titles: Record<string, string> = {
    "/commandes": "Commandes",
    "/produits": "Produits",
    "/stocks": "Stocks",
    "/fournisseurs": "Fournisseurs",
    "/clients": "Clients",
    "/comptabilite": "Comptabilité",
    "/rapports": "Rapports",
    "/parametres": "Paramètres",
  };

  return (
    <div style={{ padding: "10px 0" }}>
      <h2>{titles[location.pathname]}</h2>
      <p>Cette section sera développée prochainement.</p>
    </div>
  );
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route element={<MainLayout />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/commandes" element={<Commandes />} />
        <Route path="/produits" element={<ComingSoon />} />
        <Route path="/stocks" element={<ComingSoon />} />
        <Route path="/fournisseurs" element={<ComingSoon />} />
        <Route path="/clients" element={<ComingSoon />} />
        <Route path="/comptabilite" element={<ComingSoon />} />
        <Route path="/rapports" element={<ComingSoon />} />
        <Route path="/parametres" element={<ComingSoon />} />
      </Route>

      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

export default AppRoutes;
