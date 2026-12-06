
import { useState, type FormEvent } from "react";
import {
  Building2,
  Bell,
  SlidersHorizontal,
  ShieldCheck,
  Save,
  RotateCcw,
} from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import "./Parametres.scss";

function Parametres() {
  const { role, isAdmin } = useAuth();

  const [company, setCompany] = useState({
    name: "Vary Hikari",
    email: "varyhikari12@gmail.com",
    phone: "+261 38 67 704 22",
    address: "Madagascar",
    description: "Du producteur au consommateur.",
  });

  const [preferences, setPreferences] = useState({
    currency: "Ar",
    language: "Français",
    dateFormat: "DD/MM/YYYY",
  });

  const [notifications, setNotifications] = useState({
    newOrder: true,
    lowStock: true,
    payment: true,
    reports: false,
  });

  const [saved, setSaved] = useState(false);

  const handleCompanyChange = (
    field: keyof typeof company,
    value: string
  ) => {
    if (!isAdmin) return;

    setCompany((previous) => ({ ...previous, [field]: value }));
    setSaved(false);
  };

  const handlePreferenceChange = (
    field: keyof typeof preferences,
    value: string
  ) => {
    if (!isAdmin) return;

    setPreferences((previous) => ({ ...previous, [field]: value }));
    setSaved(false);
  };

  const handleNotificationChange = (
    field: keyof typeof notifications,
    value: boolean
  ) => {
    if (!isAdmin) return;

    setNotifications((previous) => ({ ...previous, [field]: value }));
    setSaved(false);
  };

  const handleSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!isAdmin) return;

    setSaved(true);
  };

  const handleReset = () => {
    if (!isAdmin) return;

    setCompany({
      name: "Vary Hikari",
      email: "varyhikari12@gmail.com",
      phone: "+261 38 67 704 22",
      address: "Madagascar",
      description: "Du producteur au consommateur.",
    });

    setPreferences({
      currency: "Ar",
      language: "Français",
      dateFormat: "DD/MM/YYYY",
    });

    setNotifications({
      newOrder: true,
      lowStock: true,
      payment: true,
      reports: false,
    });

    setSaved(false);
  };

  const roleLabels = {
    admin: "Administrateur",
    accountant: "Comptable",
    associate: "Associé",
    employee: "Employé",
  };

  return (
    <div className="parametres-page">
      <div className="parametres-header">
        <div>
          <h2>Paramètres</h2>
          <p>Gérez les informations et les préférences de votre application.</p>
        </div>

        {isAdmin && (
          <button
            type="button"
            className="parametres-reset-btn"
            onClick={handleReset}
          >
            <RotateCcw size={14} />
            Réinitialiser
          </button>
        )}
      </div>

      <form onSubmit={handleSave} className="parametres-content">
        {/* Informations de l'entreprise */}
        <section className="parametres-card">
          <div className="parametres-card-header">
            <div className="parametres-section-icon">
              <Building2 size={15} />
            </div>
            <div>
              <h3>Informations de l'entreprise</h3>
              <p>Les informations générales de Vary Hikari.</p>
            </div>
          </div>

          <div className="parametres-fields">
            <div className="parametres-field">
              <label>Nom de l'entreprise</label>
              <input
                type="text"
                value={company.name}
                disabled={!isAdmin}
                onChange={(e) =>
                  handleCompanyChange("name", e.target.value)
                }
              />
            </div>

            <div className="parametres-field">
              <label>Adresse e-mail</label>
              <input
                type="email"
                value={company.email}
                disabled={!isAdmin}
                onChange={(e) =>
                  handleCompanyChange("email", e.target.value)
                }
              />
            </div>

            <div className="parametres-field">
              <label>Téléphone</label>
              <input
                type="text"
                value={company.phone}
                disabled={!isAdmin}
                onChange={(e) =>
                  handleCompanyChange("phone", e.target.value)
                }
              />
            </div>

            <div className="parametres-field">
              <label>Adresse</label>
              <input
                type="text"
                value={company.address}
                disabled={!isAdmin}
                onChange={(e) =>
                  handleCompanyChange("address", e.target.value)
                }
              />
            </div>

            <div className="parametres-field parametres-field-full">
              <label>Description</label>
              <textarea
                rows={3}
                value={company.description}
                disabled={!isAdmin}
                onChange={(e) =>
                  handleCompanyChange("description", e.target.value)
                }
              />
            </div>
          </div>
        </section>

        {/* Préférences */}
        <section className="parametres-card">
          <div className="parametres-card-header">
            <div className="parametres-section-icon">
              <SlidersHorizontal size={15} />
            </div>
            <div>
              <h3>Préférences générales</h3>
              <p>Personnalisez le fonctionnement de l'application.</p>
            </div>
          </div>

          <div className="parametres-fields">
            <div className="parametres-field">
              <label>Devise</label>
              <select
                value={preferences.currency}
                disabled={!isAdmin}
                onChange={(e) =>
                  handlePreferenceChange("currency", e.target.value)
                }
              >
                <option value="Ar">Ariary (Ar)</option>
                <option value="€">Euro (€)</option>
                <option value="$">Dollar ($)</option>
              </select>
            </div>

            <div className="parametres-field">
              <label>Langue</label>
              <select
                value={preferences.language}
                disabled={!isAdmin}
                onChange={(e) =>
                  handlePreferenceChange("language", e.target.value)
                }
              >
                <option value="Français">Français</option>
                <option value="English">English</option>
                <option value="Malagasy">Malagasy</option>
              </select>
            </div>

            <div className="parametres-field">
              <label>Format de date</label>
              <select
                value={preferences.dateFormat}
                disabled={!isAdmin}
                onChange={(e) =>
                  handlePreferenceChange("dateFormat", e.target.value)
                }
              >
                <option value="DD/MM/YYYY">JJ/MM/AAAA</option>
                <option value="MM/DD/YYYY">MM/JJ/AAAA</option>
                <option value="YYYY-MM-DD">AAAA-MM-JJ</option>
              </select>
            </div>
          </div>
        </section>

        {/* Notifications */}
        <section className="parametres-card">
          <div className="parametres-card-header">
            <div className="parametres-section-icon">
              <Bell size={15} />
            </div>
            <div>
              <h3>Notifications</h3>
              <p>Choisissez les alertes que vous souhaitez recevoir.</p>
            </div>
          </div>

          <div className="parametres-options">
            <div className="parametres-option">
              <div>
                <strong>Nouvelles commandes</strong>
                <span>Être averti lorsqu'une commande est créée.</span>
              </div>
              <label className="parametres-switch">
                <input
                  type="checkbox"
                  checked={notifications.newOrder}
                  disabled={!isAdmin}
                  onChange={(e) =>
                    handleNotificationChange("newOrder", e.target.checked)
                  }
                />
                <span />
              </label>
            </div>

            <div className="parametres-option">
              <div>
                <strong>Stock faible</strong>
                <span>Recevoir une alerte lorsque le stock devient faible.</span>
              </div>
              <label className="parametres-switch">
                <input
                  type="checkbox"
                  checked={notifications.lowStock}
                  disabled={!isAdmin}
                  onChange={(e) =>
                    handleNotificationChange("lowStock", e.target.checked)
                  }
                />
                <span />
              </label>
            </div>

            <div className="parametres-option">
              <div>
                <strong>Paiements</strong>
                <span>Être averti des mouvements de paiement.</span>
              </div>
              <label className="parametres-switch">
                <input
                  type="checkbox"
                  checked={notifications.payment}
                  disabled={!isAdmin}
                  onChange={(e) =>
                    handleNotificationChange("payment", e.target.checked)
                  }
                />
                <span />
              </label>
            </div>

            <div className="parametres-option">
              <div>
                <strong>Rapports</strong>
                <span>Recevoir des rappels pour consulter les rapports.</span>
              </div>
              <label className="parametres-switch">
                <input
                  type="checkbox"
                  checked={notifications.reports}
                  disabled={!isAdmin}
                  onChange={(e) =>
                    handleNotificationChange("reports", e.target.checked)
                  }
                />
                <span />
              </label>
            </div>
          </div>
        </section>

        {/* Sécurité */}
        <section className="parametres-card">
          <div className="parametres-card-header">
            <div className="parametres-section-icon">
              <ShieldCheck size={15} />
            </div>
            <div>
              <h3>Sécurité</h3>
              <p>Informations concernant la protection de votre compte.</p>
            </div>
          </div>

          <div className="parametres-security">
            <div>
              <strong>Mot de passe</strong>
              <span>
                La modification du mot de passe sera disponible dans la gestion
                des comptes.
              </span>
            </div>
            <span className="parametres-security-status">
              {role ? roleLabels[role] : "Rôle non défini"}
            </span>
          </div>
        </section>

        {isAdmin && (
          <div className="parametres-footer">
            {saved && (
              <span className="parametres-success">
                Modifications enregistrées localement.
              </span>
            )}

            <button type="submit" className="parametres-save-btn">
              <Save size={14} />
              Enregistrer les modifications
            </button>
          </div>
        )}

        {!isAdmin && (
          <div className="parametres-footer">
            <span className="parametres-success">
              Consultation uniquement — seuls les administrateurs peuvent
              modifier ces paramètres.
            </span>
          </div>
        )}
      </form>
    </div>
  );
}

export default Parametres;
