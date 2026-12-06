
import { useEffect, useState, type FormEvent } from "react";
import {
  Building2,
  Bell,
  SlidersHorizontal,
  ShieldCheck,
  Save,
  RotateCcw,
  LoaderCircle,
} from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { supabase } from "../../lib/supabase";
import "./Parametres.scss";

const defaultCompany = {
  name: "Vary Hikari",
  email: "varyhikari12@gmail.com",
  phone: "+261 38 67 704 22",
  address: "Madagascar",
  description: "Du producteur au consommateur.",
};

const defaultPreferences = {
  currency: "Ar",
  language: "Français",
  dateFormat: "DD/MM/YYYY",
};

const defaultNotifications = {
  newOrder: true,
  lowStock: true,
  payment: true,
  reports: false,
};

type Company = typeof defaultCompany;
type Preferences = typeof defaultPreferences;
type Notifications = typeof defaultNotifications;

type SettingsRow = {
  id: string;
  company: Company;
  preferences: Preferences;
  notifications: Notifications;
};

function Parametres() {
  const { role, isAdmin } = useAuth();

  const [company, setCompany] = useState<Company>(defaultCompany);
  const [preferences, setPreferences] =
    useState<Preferences>(defaultPreferences);
  const [notifications, setNotifications] =
    useState<Notifications>(defaultNotifications);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  const roleLabels: Record<string, string> = {
    admin: "Administrateur",
    accountant: "Comptable",
    associate: "Associé",
    employee: "Employé",
  };

  // Chargement des paramètres
  const loadSettings = async () => {
    setLoading(true);
    setError("");

    const { data, error: fetchError } = await supabase
      .from("app_settings")
      .select("*")
      .eq("id", "general")
      .maybeSingle();

    if (fetchError) {
      setError("Impossible de charger les paramètres.");
      setLoading(false);
      return;
    }

    if (data) {
      const settings = data as SettingsRow;

      setCompany({
        ...defaultCompany,
        ...(settings.company || {}),
      });

      setPreferences({
        ...defaultPreferences,
        ...(settings.preferences || {}),
      });

      setNotifications({
        ...defaultNotifications,
        ...(settings.notifications || {}),
      });
    }

    setLoading(false);
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleCompanyChange = (
    field: keyof Company,
    value: string
  ) => {
    if (!isAdmin) return;

    setCompany((previous) => ({
      ...previous,
      [field]: value,
    }));

    setSaved(false);
    setError("");
  };

  const handlePreferenceChange = (
    field: keyof Preferences,
    value: string
  ) => {
    if (!isAdmin) return;

    setPreferences((previous) => ({
      ...previous,
      [field]: value,
    }));

    setSaved(false);
    setError("");
  };

  const handleNotificationChange = (
    field: keyof Notifications,
    value: boolean
  ) => {
    if (!isAdmin) return;

    setNotifications((previous) => ({
      ...previous,
      [field]: value,
    }));

    setSaved(false);
    setError("");
  };

  // Sauvegarde Supabase
  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!isAdmin || saving) return;

    setSaving(true);
    setSaved(false);
    setError("");

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      setError("Impossible d'identifier l'utilisateur connecté.");
      setSaving(false);
      return;
    }

    const { error: saveError } = await supabase
      .from("app_settings")
      .upsert(
        {
          id: "general",
          company,
          preferences,
          notifications,
          updated_at: new Date().toISOString(),
          updated_by: user.id,
        },
        { onConflict: "id" }
      );

    if (saveError) {
      console.error("Erreur sauvegarde paramètres :", saveError);
      setError("Une erreur est survenue pendant l'enregistrement.");
      setSaving(false);
      return;
    }

    setSaved(true);
    setSaving(false);
  };

  // Réinitialisation
  // const handleReset = async () => {
  //   if (!isAdmin || saving) return;

  //   const confirmed = window.confirm(
  //     "Voulez-vous vraiment réinitialiser tous les paramètres ?"
  //   );

  //   if (!confirmed) return;

  //   setCompany(defaultCompany);
  //   setPreferences(defaultPreferences);
  //   setNotifications(defaultNotifications);

  //   setSaved(false);
  //   setError("");
  // };

  const handleResetAndSave = async () => {
    if (!isAdmin || saving) return;

    const confirmed = window.confirm(
      "Voulez-vous vraiment réinitialiser et enregistrer tous les paramètres ?"
    );

    if (!confirmed) return;

    setSaving(true);
    setSaved(false);
    setError("");

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      setError("Impossible d'identifier l'utilisateur connecté.");
      setSaving(false);
      return;
    }

    const { error: resetError } = await supabase
      .from("app_settings")
      .upsert(
        {
          id: "general",
          company: defaultCompany,
          preferences: defaultPreferences,
          notifications: defaultNotifications,
          updated_at: new Date().toISOString(),
          updated_by: user.id,
        },
        { onConflict: "id" }
      );

    if (resetError) {
      console.error("Erreur réinitialisation :", resetError);
      setError("Impossible de réinitialiser les paramètres.");
      setSaving(false);
      return;
    }

    setCompany(defaultCompany);
    setPreferences(defaultPreferences);
    setNotifications(defaultNotifications);

    setSaved(true);
    setSaving(false);
  };

  return (
    <div className="parametres-page">
      <div className="parametres-header">
        <div>
          <h2>Paramètres</h2>
          <p>
            Gérez les informations et les préférences de votre application.
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            className="parametres-reset-btn"
            onClick={handleResetAndSave}
            disabled={loading || saving}
          >
            <RotateCcw size={14} />
            Réinitialiser
          </button>
        )}
      </div>

      {loading ? (
        <div className="parametres-empty">
          <LoaderCircle size={18} />
          <span>Chargement des paramètres...</span>
        </div>
      ) : (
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
                  <span>
                    Recevoir une alerte lorsque le stock devient faible.
                  </span>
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
                  <span>
                    Recevoir des rappels pour consulter les rapports.
                  </span>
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
                <p>
                  Informations concernant la protection de votre compte.
                </p>
              </div>
            </div>

            <div className="parametres-security">
              <div>
                <strong>Mot de passe</strong>
                <span>
                  La modification du mot de passe sera disponible dans la
                  gestion des comptes.
                </span>
              </div>
              <span className="parametres-security-status">
                {role ? roleLabels[role] || role : "Rôle non défini"}
              </span>
            </div>
          </section>

          {/* Messages */}
          {error && (
            <div className="parametres-error">
              {error}
            </div>
          )}

          {isAdmin && (
            <div className="parametres-footer">
              {saved && (
                <span className="parametres-success">
                  Paramètres enregistrés avec succès.
                </span>
              )}

              <button
                type="submit"
                className="parametres-save-btn"
                disabled={saving}
              >
                {saving ? (
                  <LoaderCircle size={14} className="parametres-loader" />
                ) : (
                  <Save size={14} />
                )}
                {saving ? "Enregistrement..." : "Enregistrer les modifications"}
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
      )}
    </div>
  );
}

export default Parametres;
