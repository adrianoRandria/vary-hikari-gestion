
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
import MainLayout from "../Layouts/MainLayout";
import Commandes from "../pages/Commandes/Commandes";
import Produits from "../pages/Produits/Produits";
import Stocks from "../pages/Stocks/Stocks";
import Fournisseurs from "../pages/Fournisseurs/Fournisseurs";
import Clients from "../pages/Clients/Clients";
import Comptabilite from "../pages/Comptabilite/Comptabilite";
import Rapports from "../pages/Rapports/Rapports";
import Parametres from "../pages/Parametres/Parametres";
import Administration from "../pages/Administration/Administration";

type AuthStatus = "loading" | "authenticated" | "unauthenticated";

const allowedRoles: UserRole[] = [
  "admin",
  "accountant",
  "associate",
  "employee",
];

const DEVICE_STORAGE_KEY = "vary_hikari_device_id";

function isUserRole(role: string): role is UserRole {
  return allowedRoles.includes(role as UserRole);
}

function getDeviceId(): string {
  let deviceId = localStorage.getItem(DEVICE_STORAGE_KEY);

  if (!deviceId) {
    deviceId = crypto.randomUUID();
    localStorage.setItem(DEVICE_STORAGE_KEY, deviceId);
  }

  return deviceId;
}

function getDeviceInfo() {
  const ua = navigator.userAgent;

  let browser = "Navigateur inconnu";
  let operatingSystem = "Système inconnu";

  if (ua.includes("Edg/")) browser = "Microsoft Edge";
  else if (ua.includes("Chrome/")) browser = "Google Chrome";
  else if (ua.includes("Firefox/")) browser = "Mozilla Firefox";
  else if (ua.includes("Safari/")) browser = "Safari";

  if (ua.includes("Windows")) operatingSystem = "Windows";
  else if (ua.includes("Mac OS")) operatingSystem = "macOS";
  else if (ua.includes("Android")) operatingSystem = "Android";
  else if (ua.includes("iPhone") || ua.includes("iPad")) {
    operatingSystem = "iOS";
  }
  else if (ua.includes("Linux")) operatingSystem = "Linux";

  return {
    browser,
    operatingSystem,
    deviceLabel: `${operatingSystem} - ${browser}`,
  };
}

async function registerDevice(userId: string): Promise<boolean> {
  const deviceId = getDeviceId();

  const { data: existingDevice, error: selectError } = await supabase
    .from("user_devices")
    .select("id, revoked_at")
    .eq("user_id", userId)
    .eq("device_id", deviceId)
    .maybeSingle();

  if (selectError) return false;
  if (existingDevice?.revoked_at) return false;

  const now = new Date().toISOString();

  if (existingDevice) {
    const { error } = await supabase
      .from("user_devices")
      .update({ last_seen_at: now })
      .eq("id", existingDevice.id);

    return !error;
  }

  const deviceInfo = getDeviceInfo();

  const { error } = await supabase
    .from("user_devices")
    .insert({
      user_id: userId,
      device_id: deviceId,
      device_label: deviceInfo.deviceLabel,
      browser: deviceInfo.browser,
      operating_system: deviceInfo.operatingSystem,
      last_seen_at: now,
    });

  return !error;
}

function AppRoutes() {
  const [authStatus, setAuthStatus] = useState<AuthStatus>("loading");
  const [role, setRole] = useState<UserRole | null>(null);

  const homePath = role === "accountant" ? "/commandes" : "/dashboard";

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

      const deviceRegistered = await registerDevice(session.user.id);

      if (!active) return;

      if (!deviceRegistered) {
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
      setTimeout(() => {
        void checkSession(session);
      }, 0);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (authStatus !== "authenticated") return;

    let checking = false;

    const verifyAccess = async () => {
      if (checking) return;

      checking = true;

      try {
        const { data: { user }, error: authError } =
          await supabase.auth.getUser();

        if (authError || !user) {
          await supabase.auth.signOut();
          return;
        }

        const { data: activeUser, error: userError } =
          await supabase.rpc("is_active_user");

        if (userError || !activeUser) {
          await supabase.auth.signOut();
          return;
        }

        const deviceId = getDeviceId();

        const { data: device, error: deviceError } = await supabase
          .from("user_devices")
          .select("id, revoked_at")
          .eq("user_id", user.id)
          .eq("device_id", deviceId)
          .maybeSingle();

        if (deviceError || !device || device.revoked_at) {
          await supabase.auth.signOut();
          return;
        }

        await supabase
          .from("user_devices")
          .update({ last_seen_at: new Date().toISOString() })
          .eq("id", device.id);

      } catch {
        // Une erreur réseau temporaire ne déconnecte pas immédiatement.
      } finally {
        checking = false;
      }
    };

    const interval = window.setInterval(() => {
      void verifyAccess();
    }, 30000);

    return () => window.clearInterval(interval);
  }, [authStatus]);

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
              ? <Navigate to={homePath} replace />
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
          <Route
            path="/dashboard"
            element={
              role === "accountant"
                ? <Navigate to="/commandes" replace />
                : <Dashboard />
            }
          />

          <Route path="/commandes" element={<Commandes />} />
          <Route path="/produits" element={<Produits />} />
          <Route path="/stocks" element={<Stocks />} />

          <Route
            path="/fournisseurs"
            element={
              role === "accountant"
                ? <Navigate to="/commandes" replace />
                : <Fournisseurs />
            }
          />

          <Route path="/clients" element={<Clients />} />
          <Route path="/comptabilite" element={<Comptabilite />} />

          <Route
            path="/rapports"
            element={
              role === "accountant"
                ? <Navigate to="/commandes" replace />
                : <Rapports />
            }
          />

          <Route
            path="/parametres"
            element={
              role === "accountant"
                ? <Navigate to="/commandes" replace />
                : <Parametres />
            }
          />
        </Route>

        <Route
          path="/administration"
          element={
            authStatus === "authenticated" && role === "admin"
              ? <MainLayout />
              : <Navigate to={homePath} replace />
          }
        >
          <Route index element={<Administration />} />
        </Route>

        <Route
          path="/"
          element={<Navigate to={homePath} replace />}
        />

        <Route
          path="*"
          element={<Navigate to={homePath} replace />}
        />
      </Routes>
    </AuthContext.Provider>
  );
}

export default AppRoutes;
