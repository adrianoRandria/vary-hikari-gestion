
import { useEffect, useState } from "react";
import {
  Navigate,
  Route,
  Routes,
} from "react-router-dom";

import { LoaderCircle } from "lucide-react";
import type { Session } from "@supabase/supabase-js";

import { supabase } from "../lib/supabase";
import {
  AuthContext,
  type UserRole,
} from "../contexts/AuthContext";

import Login from "../pages/Login/Login";
import Dashboard from "../pages/Dashboard/Dashboard";
import MainLayout from "../layouts/MainLayout";
import Commandes from "../pages/Commandes/Commandes";
import Produits from "../pages/Produits/Produits";
import Stocks from "../pages/Stocks/Stocks";
import Fournisseurs from "../pages/Fournisseurs/Fournisseurs";
import Clients from "../pages/Clients/Clients";
import Comptabilite from "../pages/Comptabilite/Comptabilite";
import Rapports from "../pages/Rapports/Rapports";
import Parametres from "../pages/Parametres/Parametres";

type AuthStatus = "loading" | "authenticated" | "unauthenticated";

const allowedRoles: UserRole[] = [
  "admin",
  "accountant",
  "associate",
  "employee",
];

function isUserRole(role: string): role is UserRole {
  return allowedRoles.includes(role as UserRole);
}

function AppRoutes() {
  const [authStatus, setAuthStatus] = useState<AuthStatus>("loading");
  const [role, setRole] = useState<UserRole | null>(null);

  useEffect(() => {
    let active = true;

    const checkSession = async (session: Session | null) => {
      if (!session) {
        if (active) {
          setRole(null);
          setAuthStatus("unauthenticated");
        }
        return;
      }

      const { data: profile, error } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", session.user.id)
        .single();

      if (!active) return;

      if (error || !profile || !isUserRole(profile.role)) {
        setRole(null);
        setAuthStatus("unauthenticated");
        await supabase.auth.signOut();
        return;
      }

      setRole(profile.role);
      setAuthStatus("authenticated");
    };

    supabase.auth.getSession().then(({ data }) => {
      void checkSession(data.session);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      // On diffère la vérification pour éviter un conflit avec Supabase Auth.
      setTimeout(() => {
        void checkSession(session);
      }, 0);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  if (authStatus === "loading") {
  return (
    <div className="session-loader">
      <LoaderCircle className="session-loader-icon" />
      <span>Chargement de la session...</span>
    </div>
  );
}

  return (
    <AuthContext.Provider
      value={{
        role,
        isAdmin: role === "admin",
      }}
    >
      <Routes>
        <Route
          path="/login"
          element={
            authStatus === "authenticated"
              ? <Navigate to="/dashboard" replace />
              : <Login />
          }
        />

        <Route
          element={
            authStatus === "authenticated"
              ? <MainLayout />
              : <Navigate to="/login" replace />
          }
        >
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/commandes" element={<Commandes />} />
          <Route path="/produits" element={<Produits />} />
          <Route path="/stocks" element={<Stocks />} />
          <Route path="/fournisseurs" element={<Fournisseurs />} />
          <Route path="/clients" element={<Clients />} />
          <Route path="/comptabilite" element={<Comptabilite />} />
          <Route path="/rapports" element={<Rapports />} />
          <Route path="/parametres" element={<Parametres />} />
        </Route>

        <Route
          path="/"
          element={<Navigate to="/dashboard" replace />}
        />

        <Route
          path="*"
          element={<Navigate to="/dashboard" replace />}
        />
      </Routes>
    </AuthContext.Provider>
  );
}

export default AppRoutes;
