
import { useState, type FormEvent } from "react";
import {
  Asterisk,
  UserRound,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowRight,
} from "lucide-react";
import logo from "../../assets/logohikariblanc.png"

import "./Login.scss";

function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setError("L'authentification sera configurée à l'étape suivante.");
  };

  return (
    <main className="login">
      <div className="login-card">

        <section className="login-cover">
          <div className="login-brand">
            <img src={logo} alt="image indisponible" />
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
              <p>
                Espace administration
              </p>
            </div>

            <form className="login-form" onSubmit={handleSubmit}>

              <div className="form-group">
                <label htmlFor="username">
                  Nom d'utilisateur
                </label>

                <div className="input-container">
                  <UserRound size={16} />

                  <input
                    id="username"
                    type="text"
                    placeholder="Votre nom d'utilisateur"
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

              <button className="login-button" type="submit">
                <span>Se connecter</span>
                {/* <ArrowRight size={16} /> */}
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
