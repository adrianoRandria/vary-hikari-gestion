
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import {
  UserRound,
  LockKeyhole,
  Eye,
  EyeOff,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import type { UserRole } from "../../contexts/AuthContext";
import logo from "../../assets/logohikariblanc.png";

import "./Login.scss";

function Login() {
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setError("");
    setLoading(true);

    try {
      const { data, error: loginError } =
        await supabase.auth.signInWithPassword({
          email: username.trim(),
          password,
        });

      if (loginError || !data.user) {
        setError("Adresse e-mail ou mot de passe incorrect.");
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", data.user.id)
        .single();

      const allowedRoles: UserRole[] = [
        "admin",
        "accountant",
        "associate",
        "employee",
      ];

      if (
        profileError ||
        !profile ||
        !allowedRoles.includes(profile.role as UserRole)
      ) {
        await supabase.auth.signOut();
        setError("Accès refusé. Aucun profil autorisé n'est associé à ce compte.");
        return;
      }

      navigate("/dashboard", { replace: true });
    } catch {
      setError("Une erreur est survenue. Réessayez.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login">
      <div className="login-card">
        <section className="login-cover">
          <div className="login-brand">
            <img src={logo} alt="Logo Vary Hikari" />
          </div>

          <div className="login-cover-content">
            <h1>
              Gestion des activité
              <br />
              de Vary hikari.
            </h1>

            <p>
              Les opération sur les commandes et les stock sur un seul plateforme,
            </p>
          </div>

          <span className="login-cover-footer">
            Vary Hikari Gestion
          </span>
        </section>

        <section className="login-content">
          <div className="login-form-container">
            <div className="login-heading">
              <h2>Bienvenue</h2>
              <p>Espace administration</p>
            </div>

            <form className="login-form" onSubmit={handleSubmit}>
              <div className="form-group">
                <label htmlFor="username">
                  Adresse e-mail
                </label>

                <div className="input-container">
                  <UserRound size={16} />

                  <input
                    id="username"
                    type="email"
                    placeholder="Votre adresse e-mail"
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                    autoComplete="username"
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="password">
                  Mot de passe
                </label>

                <div className="input-container">
                  <LockKeyhole size={16} />

                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Votre mot de passe"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="current-password"
                    required
                  />

                  <button
                    className="password-toggle"
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={
                      showPassword
                        ? "Masquer le mot de passe"
                        : "Afficher le mot de passe"
                    }
                  >
                    {showPassword ? (
                      <EyeOff size={16} />
                    ) : (
                      <Eye size={16} />
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <p className="login-error">
                  {error}
                </p>
              )}

              <button
                className="login-button"
                type="submit"
                disabled={loading}
              >
                <span>
                  {loading ? "Connexion..." : "Se connecter"}
                </span>
              </button>
            </form>

            <p className="login-security">
              <LockKeyhole size={13} />
              Accès réservé au personnel autorisé
            </p>
          </div>

          <span className="login-copyright">
            © 2026 Vary Hikari. Tous droits réservés.
          </span>
        </section>
      </div>
    </main>
  );
}

export default Login;
