
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";

import {
  Search,
  Plus,
  Users,
  UserCheck,
  UserX,
  Eye,
  Pencil,
  Trash2,
  X,
  Phone,
  Mail,
  MapPin,
} from "lucide-react";

import { useAuth } from "../../contexts/AuthContext";
import { supabase } from "../../lib/supabase";

import "./Clients.scss";

type Client = {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  status: "Actif" | "Inactif";
};

type ClientForm = {
  name: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  status: "Actif" | "Inactif";
};

const emptyForm: ClientForm = {
  name: "",
  phone: "",
  email: "",
  address: "",
  notes: "",
  status: "Actif",
};

function Clients() {
  const { isAdmin } = useAuth();

  const [clients, setClients] = useState<Client[]>([]);
  const [search, setSearch] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  const [editingClient, setEditingClient] =
    useState<Client | null>(null);

  const [selectedClient, setSelectedClient] =
    useState<Client | null>(null);

  const [deletingClient, setDeletingClient] =
    useState<Client | null>(null);

  const [form, setForm] = useState<ClientForm>(emptyForm);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  // Chargement des clients
  const loadClients = useCallback(async () => {
    setLoading(true);
    setError("");

    const { data, error } = await supabase
      .from("customers")
      .select(
        "id, name, phone, email, address, notes, status"
      )
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Erreur chargement clients :", error);
      setError("Impossible de charger les clients.");
      setLoading(false);
      return;
    }

    const formattedClients: Client[] = (data ?? []).map(
      (client) => ({
        id: client.id,
        name: client.name,
        phone: client.phone ?? "",
        email: client.email ?? "",
        address: client.address ?? "",
        notes: client.notes ?? "",
        status:
          client.status === "active" ? "Actif" : "Inactif",
      })
    );

    setClients(formattedClients);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadClients();
  }, [loadClients]);

  // Recherche
  const filteredClients = useMemo(() => {
    const value = search.toLowerCase().trim();

    return clients.filter((client) =>
      [
        client.name,
        client.phone,
        client.email,
        client.address,
      ].some((item) => item.toLowerCase().includes(value))
    );
  }, [clients, search]);

  // Statistiques
  const activeCount = clients.filter(
    (client) => client.status === "Actif"
  ).length;

  const inactiveCount = clients.length - activeCount;

  // Ajouter un client
  const openAddForm = () => {
    if (!isAdmin) return;

    setError("");
    setEditingClient(null);
    setForm(emptyForm);
    setShowForm(true);
  };

  // Modifier un client
  const openEditForm = (client: Client) => {
    if (!isAdmin) return;

    setError("");
    setEditingClient(client);

    setForm({
      name: client.name,
      phone: client.phone,
      email: client.email,
      address: client.address,
      notes: client.notes,
      status: client.status,
    });

    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingClient(null);
    setForm(emptyForm);
    setError("");
  };

  // Enregistrement
  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (!isAdmin || saving) return;

    if (!form.name.trim() || !form.phone.trim()) {
      setError("Le nom et le téléphone sont obligatoires.");
      return;
    }

    setSaving(true);
    setError("");

    const clientData = {
      name: form.name.trim(),
      phone: form.phone.trim(),
      email: form.email.trim() || null,
      address: form.address.trim() || null,
      notes: form.notes.trim() || null,
      status: form.status === "Actif" ? "active" : "inactive",
    };

    let saveError;

    if (editingClient) {
      const result = await supabase
        .from("customers")
        .update(clientData)
        .eq("id", editingClient.id);

      saveError = result.error;
    } else {
      const result = await supabase
        .from("customers")
        .insert(clientData);

      saveError = result.error;
    }

    if (saveError) {
      console.error("Erreur enregistrement client :", saveError);

      setError(
        "Impossible d'enregistrer le client. Vérifiez les permissions et les informations."
      );

      setSaving(false);
      return;
    }

    await loadClients();

    closeForm();
    setSaving(false);
  };

  // Suppression
  const handleDelete = async () => {
    if (!isAdmin || !deletingClient || deleting) return;

    setDeleting(true);
    setError("");

    const { error: deleteError } = await supabase
      .from("customers")
      .delete()
      .eq("id", deletingClient.id);

    if (deleteError) {
      console.error("Erreur suppression client :", deleteError);

      setError(
        "Impossible de supprimer ce client. Il possède peut-être déjà des commandes enregistrées."
      );

      setDeleting(false);
      return;
    }

    if (selectedClient?.id === deletingClient.id) {
      setSelectedClient(null);
      setShowDetails(false);
    }

    setDeletingClient(null);
    setDeleting(false);

    await loadClients();
  };

  return (
    <div className="clients-page">
      <div className="clients-heading">
        <div>
          <h2>Clients</h2>
          <p>Gérez les informations et les coordonnées de vos clients.</p>
        </div>

        {isAdmin && (
          <button
            type="button"
            className="clients-add-btn"
            onClick={openAddForm}
          >
            <Plus size={15} />
            Ajouter un client
          </button>
        )}
      </div>

      {error && !showForm && !deletingClient && (
        <p className="clients-error">{error}</p>
      )}

      <div className="clients-stats">
        <div className="clients-stat-card">
          <div className="clients-stat-icon">
            <Users size={17} />
          </div>
          <div>
            <span className="clients-stat-value">
              {clients.length}
            </span>
            <span className="clients-stat-label">
              Total clients
            </span>
          </div>
        </div>

        <div className="clients-stat-card">
          <div className="clients-stat-icon active">
            <UserCheck size={17} />
          </div>
          <div>
            <span className="clients-stat-value">
              {activeCount}
            </span>
            <span className="clients-stat-label">
              Clients actifs
            </span>
          </div>
        </div>

        <div className="clients-stat-card">
          <div className="clients-stat-icon inactive">
            <UserX size={17} />
          </div>
          <div>
            <span className="clients-stat-value">
              {inactiveCount}
            </span>
            <span className="clients-stat-label">
              Clients inactifs
            </span>
          </div>
        </div>
      </div>

      <div className="clients-content">
        <div className="clients-toolbar">
          <div className="clients-search">
            <Search size={15} />
            <input
              type="text"
              placeholder="Rechercher un client..."
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
            />
          </div>

          <span className="clients-result-count">
            {filteredClients.length} client(s)
          </span>
        </div>

        <div className="clients-table-wrapper">
          <table className="clients-table">
            <thead>
              <tr>
                <th>CLIENT</th>
                <th>TÉLÉPHONE</th>
                <th>EMAIL</th>
                <th>ADRESSE</th>
                <th>STATUT</th>
                <th>ACTIONS</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6}>
                    <div className="clients-empty">
                      Chargement des clients...
                    </div>
                  </td>
                </tr>
              ) : filteredClients.length > 0 ? (
                filteredClients.map((client) => (
                  <tr key={client.id}>
                    <td>
                      <div className="clients-name-cell">
                        <div className="clients-avatar">
                          {client.name.charAt(0).toUpperCase()}
                        </div>
                        <span>{client.name}</span>
                      </div>
                    </td>

                    <td>{client.phone || "—"}</td>
                    <td>{client.email || "—"}</td>
                    <td>{client.address || "—"}</td>

                    <td>
                      <span
                        className={`clients-status ${
                          client.status === "Actif"
                            ? "active"
                            : "inactive"
                        }`}
                      >
                        {client.status}
                      </span>
                    </td>

                    <td>
                      <div className="clients-actions">
                        <button
                          type="button"
                          title="Voir les détails"
                          onClick={() => {
                            setSelectedClient(client);
                            setShowDetails(true);
                          }}
                        >
                          <Eye size={14} />
                        </button>

                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              title="Modifier"
                              onClick={() => openEditForm(client)}
                            >
                              <Pencil size={14} />
                            </button>

                            <button
                              type="button"
                              title="Supprimer"
                              className="delete"
                              onClick={() =>
                                setDeletingClient(client)
                              }
                            >
                              <Trash2 size={14} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6}>
                    <div className="clients-empty">
                      <Users size={25} />
                      <span>
                        {search
                          ? "Aucun client trouvé."
                          : "Aucun client enregistré pour le moment."}
                      </span>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Formulaire ajout / modification */}

      {isAdmin && showForm && (
        <div
          className="clients-overlay"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closeForm();
            }
          }}
        >
          <div
            className="clients-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="clients-modal-header">
              <div>
                <h3>
                  {editingClient
                    ? "Modifier le client"
                    : "Ajouter un client"}
                </h3>
                <p>Renseignez les informations du client.</p>
              </div>

              <button type="button" onClick={closeForm}>
                <X size={17} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="clients-form-body">
                <div className="clients-form-group">
                  <label>Nom complet *</label>
                  <input
                    type="text"
                    placeholder="Nom du client"
                    value={form.name}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        name: event.target.value,
                      })
                    }
                    required
                  />
                </div>

                <div className="clients-form-row">
                  <div className="clients-form-group">
                    <label>Téléphone *</label>
                    <input
                      type="tel"
                      placeholder="034 XX XXX XX"
                      value={form.phone}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          phone: event.target.value,
                        })
                      }
                      required
                    />
                  </div>

                  <div className="clients-form-group">
                    <label>Email</label>
                    <input
                      type="email"
                      placeholder="exemple@email.com"
                      value={form.email}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          email: event.target.value,
                        })
                      }
                    />
                  </div>
                </div>

                <div className="clients-form-group">
                  <label>Adresse</label>
                  <input
                    type="text"
                    placeholder="Adresse du client"
                    value={form.address}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        address: event.target.value,
                      })
                    }
                  />
                </div>

                <div className="clients-form-group">
                  <label>Statut</label>
                  <select
                    value={form.status}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        status: event.target.value as Client["status"],
                      })
                    }
                  >
                    <option value="Actif">Actif</option>
                    <option value="Inactif">Inactif</option>
                  </select>
                </div>

                <div className="clients-form-group">
                  <label>Notes</label>
                  <textarea
                    rows={3}
                    placeholder="Informations complémentaires..."
                    value={form.notes}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        notes: event.target.value,
                      })
                    }
                  />
                </div>
              </div>

              {error && (
                <p className="clients-error">{error}</p>
              )}

              <div className="clients-modal-footer">
                <button
                  type="button"
                  className="clients-cancel-btn"
                  onClick={closeForm}
                  disabled={saving}
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  className="clients-submit-btn"
                  disabled={saving}
                >
                  {saving
                    ? "Enregistrement..."
                    : editingClient
                      ? "Enregistrer"
                      : "Ajouter le client"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Détails du client */}

      {showDetails && selectedClient && (
        <div
          className="clients-overlay"
          onClick={() => setShowDetails(false)}
        >
          <div
            className="clients-modal clients-detail-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="clients-modal-header">
              <div>
                <h3>Détails du client</h3>
                <p>Informations générales</p>
              </div>

              <button
                type="button"
                onClick={() => setShowDetails(false)}
              >
                <X size={17} />
              </button>
            </div>

            <div className="clients-detail-body">
              <div className="clients-detail-profile">
                <div className="clients-detail-avatar">
                  {selectedClient.name.charAt(0).toUpperCase()}
                </div>

                <div>
                  <h3>{selectedClient.name}</h3>
                  <span
                    className={`clients-status ${
                      selectedClient.status === "Actif"
                        ? "active"
                        : "inactive"
                    }`}
                  >
                    {selectedClient.status}
                  </span>
                </div>
              </div>

              <div className="clients-detail-info">
                <div>
                  <Phone size={15} />
                  <span>
                    {selectedClient.phone || "Téléphone non renseigné"}
                  </span>
                </div>

                <div>
                  <Mail size={15} />
                  <span>
                    {selectedClient.email || "Aucun email renseigné"}
                  </span>
                </div>

                <div>
                  <MapPin size={15} />
                  <span>
                    {selectedClient.address || "Aucune adresse renseignée"}
                  </span>
                </div>
              </div>

              {selectedClient.notes && (
                <div className="clients-detail-notes">
                  <label>Notes</label>
                  <p>{selectedClient.notes}</p>
                </div>
              )}
            </div>

            <div className="clients-modal-footer">
              <button
                type="button"
                className="clients-cancel-btn"
                onClick={() => setShowDetails(false)}
              >
                Fermer
              </button>

              {isAdmin && (
                <button
                  type="button"
                  className="clients-submit-btn"
                  onClick={() => {
                    const client = selectedClient;
                    setShowDetails(false);
                    openEditForm(client);
                  }}
                >
                  <Pencil size={13} />
                  Modifier
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Confirmation suppression */}

      {isAdmin && deletingClient && (
        <div
          className="clients-overlay"
          onClick={() => {
            if (!deleting) setDeletingClient(null);
          }}
        >
          <div
            className="clients-modal clients-delete-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="clients-modal-header">
              <div>
                <h3>Supprimer ce client ?</h3>
                <p>
                  Voulez-vous vraiment supprimer {deletingClient.name} ?
                </p>
              </div>

              <button
                type="button"
                onClick={() => setDeletingClient(null)}
                disabled={deleting}
              >
                <X size={17} />
              </button>
            </div>

            {error && (
              <p className="clients-error">{error}</p>
            )}

            <div className="clients-modal-footer">
              <button
                type="button"
                className="clients-cancel-btn"
                onClick={() => setDeletingClient(null)}
                disabled={deleting}
              >
                Annuler
              </button>

              <button
                type="button"
                className="clients-delete-btn"
                onClick={handleDelete}
                disabled={deleting}
              >
                {deleting ? "Suppression..." : "Supprimer"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Clients;
