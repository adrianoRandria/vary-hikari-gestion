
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
  Truck,
  Users,
  CircleCheck,
  CircleX,
  Eye,
  Pencil,
  Trash2,
  X,
  Phone,
  Mail,
  MapPin,
  Building2,
  Package,
} from "lucide-react";

import { useAuth } from "../../contexts/AuthContext";
import { supabase } from "../../lib/supabase";

import "./Fournisseurs.scss";

type Supplier = {
  id: string;
  name: string;
  contact: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  status: "Actif" | "Inactif";
};

type SupplierForm = {
  name: string;
  contact: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  status: "Actif" | "Inactif";
};

type PurchaseHistory = {
  id: string;
  reference: string;
  purchase_date: string;
  status: string;
  notes: string;
  total: number;
  items: {
    productName: string;
    quantity: number;
    unitCost: number;
    totalCost: number;
    unit: string;
  }[];
};

const emptyForm: SupplierForm = {
  name: "",
  contact: "",
  phone: "",
  email: "",
  address: "",
  notes: "",
  status: "Actif",
};

const formatAmount = (amount: number) =>
  `${amount.toLocaleString("fr-FR")} Ar`;

const formatDate = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString("fr-FR");

const getStatusLabel = (status: string) => {
  switch (status) {
    case "received":
      return "Réceptionné";
    case "cancelled":
      return "Annulé";
    case "pending":
      return "En attente";
    default:
      return status;
  }
};

function Fournisseurs() {
  const { isAdmin } = useAuth();

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);

  const [selectedSupplier, setSelectedSupplier] =
    useState<Supplier | null>(null);

  const [editingSupplier, setEditingSupplier] =
    useState<Supplier | null>(null);

  const [form, setForm] = useState<SupplierForm>(emptyForm);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [purchaseHistory, setPurchaseHistory] =
    useState<PurchaseHistory[]>([]);

  const [loadingPurchases, setLoadingPurchases] = useState(false);

  // Chargement des fournisseurs
  const loadSuppliers = useCallback(async () => {
    setLoading(true);
    setError("");

    const { data, error } = await supabase
      .from("suppliers")
      .select(
        "id, name, contact, phone, email, address, notes, status"
      )
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Erreur chargement fournisseurs :", error);
      setError("Impossible de charger les fournisseurs.");
      setLoading(false);
      return;
    }

    const formattedSuppliers: Supplier[] = (data ?? []).map(
      (supplier) => ({
        id: supplier.id,
        name: supplier.name,
        contact: supplier.contact ?? "",
        phone: supplier.phone ?? "",
        email: supplier.email ?? "",
        address: supplier.address ?? "",
        notes: supplier.notes ?? "",
        status:
          supplier.status === "active" ? "Actif" : "Inactif",
      })
    );

    setSuppliers(formattedSuppliers);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadSuppliers();
  }, [loadSuppliers]);

  // Recherche
  const filteredSuppliers = useMemo(() => {
    const value = search.toLowerCase().trim();

    return suppliers.filter((supplier) =>
      [
        supplier.name,
        supplier.contact,
        supplier.phone,
        supplier.email,
        supplier.address,
      ].some((item) => item.toLowerCase().includes(value))
    );
  }, [suppliers, search]);

  const activeCount = suppliers.filter(
    (supplier) => supplier.status === "Actif"
  ).length;

  const inactiveCount = suppliers.length - activeCount;

  // Chargement de l'historique des achats d'un fournisseur
  useEffect(() => {
    if (!selectedSupplier) {
      setPurchaseHistory([]);
      return;
    }

    let cancelled = false;

    const loadPurchaseHistory = async () => {
      setLoadingPurchases(true);

      const { data: purchases, error: purchaseError } =
        await supabase
          .from("supplier_purchases")
          .select("id, reference, purchase_date, status, notes")
          .eq("supplier_id", selectedSupplier.id)
          .order("purchase_date", { ascending: false });

      if (purchaseError) {
        console.error("Erreur historique achats :", purchaseError);

        if (!cancelled) {
          setPurchaseHistory([]);
          setLoadingPurchases(false);
        }

        return;
      }

      if (!purchases || purchases.length === 0) {
        if (!cancelled) {
          setPurchaseHistory([]);
          setLoadingPurchases(false);
        }

        return;
      }

      const purchaseIds = purchases.map((purchase) => purchase.id);

      const { data: items, error: itemsError } = await supabase
        .from("supplier_purchase_items")
        .select(
          "purchase_id, product_id, quantity, unit_cost, total_cost"
        )
        .in("purchase_id", purchaseIds);

      if (itemsError) {
        console.error("Erreur articles achats :", itemsError);

        if (!cancelled) {
          setPurchaseHistory([]);
          setLoadingPurchases(false);
        }

        return;
      }

      const productIds = [
        ...new Set((items ?? []).map((item) => item.product_id)),
      ];

      let products: {
        id: string;
        name: string;
        unit: string;
      }[] = [];

      if (productIds.length > 0) {
        const { data: productData, error: productError } =
          await supabase
            .from("products")
            .select("id, name, unit")
            .in("id", productIds);

        if (productError) {
          console.error("Erreur produits achats :", productError);
        } else {
          products = productData ?? [];
        }
      }

      const formattedPurchases: PurchaseHistory[] = purchases.map(
        (purchase) => {
          const purchaseItems = (items ?? [])
            .filter((item) => item.purchase_id === purchase.id)
            .map((item) => {
              const product = products.find(
                (product) => product.id === item.product_id
              );

              const quantity = Number(item.quantity);
              const unitCost = Number(item.unit_cost);
              const totalCost =
                item.total_cost !== null
                  ? Number(item.total_cost)
                  : quantity * unitCost;

              return {
                productName: product?.name ?? "Produit inconnu",
                quantity,
                unitCost,
                totalCost,
                unit: product?.unit ?? "",
              };
            });

          return {
            id: purchase.id,
            reference: purchase.reference,
            purchase_date: purchase.purchase_date,
            status: purchase.status,
            notes: purchase.notes ?? "",
            total: purchaseItems.reduce(
              (sum, item) => sum + item.totalCost,
              0
            ),
            items: purchaseItems,
          };
        }
      );

      if (!cancelled) {
        setPurchaseHistory(formattedPurchases);
        setLoadingPurchases(false);
      }
    };

    void loadPurchaseHistory();

    return () => {
      cancelled = true;
    };
  }, [selectedSupplier]);

  // Ouverture du formulaire d'ajout
  const openAddModal = () => {
    if (!isAdmin) return;

    setError("");
    setEditingSupplier(null);
    setForm(emptyForm);
    setShowForm(true);
  };

  // Ouverture du formulaire de modification
  const openEditModal = (supplier: Supplier) => {
    if (!isAdmin) return;

    setError("");
    setEditingSupplier(supplier);

    setForm({
      name: supplier.name,
      contact: supplier.contact,
      phone: supplier.phone,
      email: supplier.email,
      address: supplier.address,
      notes: supplier.notes,
      status: supplier.status,
    });

    setShowForm(true);
  };

  const closeFormModal = () => {
    setShowForm(false);
    setEditingSupplier(null);
    setForm(emptyForm);
    setError("");
  };

  // Ajout et modification
  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!isAdmin || saving) return;

    if (!form.name.trim() || !form.phone.trim()) {
      setError("Le nom et le téléphone sont obligatoires.");
      return;
    }

    setSaving(true);
    setError("");

    const supplierData = {
      name: form.name.trim(),
      contact: form.contact.trim() || null,
      phone: form.phone.trim(),
      email: form.email.trim() || null,
      address: form.address.trim() || null,
      notes: form.notes.trim() || null,
      status: form.status === "Actif" ? "active" : "inactive",
    };

    let saveError;

    if (editingSupplier) {
      const result = await supabase
        .from("suppliers")
        .update(supplierData)
        .eq("id", editingSupplier.id);

      saveError = result.error;
    } else {
      const result = await supabase
        .from("suppliers")
        .insert(supplierData);

      saveError = result.error;
    }

    if (saveError) {
      console.error("Erreur enregistrement fournisseur :", saveError);

      setError(
        "Impossible d'enregistrer le fournisseur. Vérifiez les permissions et les informations."
      );

      setSaving(false);
      return;
    }

    await loadSuppliers();

    closeFormModal();
    setSaving(false);
  };

  // Suppression
  const deleteSupplier = async (supplier: Supplier) => {
    if (!isAdmin) return;

    const confirmed = window.confirm(
      `Voulez-vous vraiment supprimer le fournisseur "${supplier.name}" ?`
    );

    if (!confirmed) return;

    setError("");

    const { error } = await supabase
      .from("suppliers")
      .delete()
      .eq("id", supplier.id);

    if (error) {
      console.error("Erreur suppression fournisseur :", error);

      window.alert(
        "Impossible de supprimer ce fournisseur. Il possède peut-être déjà des achats enregistrés."
      );

      return;
    }

    if (selectedSupplier?.id === supplier.id) {
      setSelectedSupplier(null);
    }

    await loadSuppliers();
  };

  return (
    <div className="fournisseurs">
      <div className="fournisseurs-header">
        <div>
          <h2>Fournisseurs</h2>
          <p>Gérez vos fournisseurs et leurs informations.</p>
        </div>

        {isAdmin && (
          <button
            className="fournisseurs-add"
            type="button"
            onClick={openAddModal}
          >
            <Plus size={15} />
            Ajouter un fournisseur
          </button>
        )}
      </div>

      {error && !showForm && (
        <p className="fournisseurs-error">{error}</p>
      )}

      <div className="fournisseurs-cards">
        <div className="fournisseurs-card">
          <div className="fournisseurs-card-icon">
            <Users size={17} />
          </div>
          <div>
            <span>Total fournisseurs</span>
            <strong>{suppliers.length}</strong>
          </div>
        </div>

        <div className="fournisseurs-card">
          <div className="fournisseurs-card-icon">
            <CircleCheck size={17} />
          </div>
          <div>
            <span>Fournisseurs actifs</span>
            <strong>{activeCount}</strong>
          </div>
        </div>

        <div className="fournisseurs-card">
          <div className="fournisseurs-card-icon">
            <CircleX size={17} />
          </div>
          <div>
            <span>Fournisseurs inactifs</span>
            <strong>{inactiveCount}</strong>
          </div>
        </div>
      </div>

      <div className="fournisseurs-content">
        <div className="fournisseurs-toolbar">
          <div className="fournisseurs-search">
            <Search size={15} />
            <input
              type="text"
              placeholder="Rechercher un fournisseur..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <span className="fournisseurs-result">
            {filteredSuppliers.length} résultat(s)
          </span>
        </div>

        <div className="fournisseurs-table-wrapper">
          <table className="fournisseurs-table">
            <thead>
              <tr>
                <th>FOURNISSEUR</th>
                <th>CONTACT</th>
                <th>TÉLÉPHONE</th>
                <th>EMAIL</th>
                <th>STATUT</th>
                <th>ACTIONS</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6}>
                    <div className="fournisseurs-empty">
                      Chargement des fournisseurs...
                    </div>
                  </td>
                </tr>
              ) : filteredSuppliers.length > 0 ? (
                filteredSuppliers.map((supplier) => (
                  <tr key={supplier.id}>
                    <td>
                      <div className="fournisseurs-name">
                        <div className="fournisseurs-avatar">
                          <Building2 size={15} />
                        </div>
                        <strong>{supplier.name}</strong>
                      </div>
                    </td>

                    <td>{supplier.contact || "—"}</td>
                    <td>{supplier.phone || "—"}</td>
                    <td>{supplier.email || "—"}</td>

                    <td>
                      <span
                        className={`fournisseurs-status ${
                          supplier.status === "Actif"
                            ? "active"
                            : "inactive"
                        }`}
                      >
                        {supplier.status}
                      </span>
                    </td>

                    <td>
                      <div className="fournisseurs-actions">
                        <button
                          type="button"
                          title="Voir les détails"
                          onClick={() => setSelectedSupplier(supplier)}
                        >
                          <Eye size={15} />
                        </button>

                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              title="Modifier"
                              onClick={() => openEditModal(supplier)}
                            >
                              <Pencil size={14} />
                            </button>

                            <button
                              type="button"
                              className="delete"
                              title="Supprimer"
                              onClick={() => deleteSupplier(supplier)}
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
                    <div className="fournisseurs-empty">
                      <div className="fournisseurs-empty-icon">
                        <Truck size={19} />
                      </div>

                      <strong>
                        {search
                          ? "Aucun fournisseur trouvé"
                          : "Aucun fournisseur enregistré"}
                      </strong>

                      <p>
                        {search
                          ? "Essayez avec un autre terme de recherche."
                          : "Aucun fournisseur n'est encore enregistré."}
                      </p>

                      {!search && isAdmin && (
                        <button
                          type="button"
                          onClick={openAddModal}
                        >
                          <Plus size={14} />
                          Ajouter un fournisseur
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Formulaire fournisseur */}
      {isAdmin && showForm && (
        <div
          className="fournisseurs-overlay"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closeFormModal();
            }
          }}
        >
          <div
            className="fournisseurs-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="fournisseurs-modal-header">
              <div>
                <h3>
                  {editingSupplier
                    ? "Modifier le fournisseur"
                    : "Nouveau fournisseur"}
                </h3>
                <p>Renseignez les informations du fournisseur.</p>
              </div>

              <button
                type="button"
                className="close"
                onClick={closeFormModal}
              >
                <X size={17} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="fournisseurs-form">
                <div className="fournisseurs-field full">
                  <label>Nom du fournisseur *</label>
                  <input
                    type="text"
                    placeholder="Ex : Fournisseur Riz..."
                    value={form.name}
                    onChange={(event) =>
                      setForm({ ...form, name: event.target.value })
                    }
                    required
                  />
                </div>

                <div className="fournisseurs-field">
                  <label>Personne à contacter</label>
                  <input
                    type="text"
                    placeholder="Nom du contact"
                    value={form.contact}
                    onChange={(event) =>
                      setForm({ ...form, contact: event.target.value })
                    }
                  />
                </div>

                <div className="fournisseurs-field">
                  <label>Téléphone *</label>
                  <input
                    type="tel"
                    placeholder="Ex : 034 00 000 00"
                    value={form.phone}
                    onChange={(event) =>
                      setForm({ ...form, phone: event.target.value })
                    }
                    required
                  />
                </div>

                <div className="fournisseurs-field full">
                  <label>Adresse e-mail</label>
                  <input
                    type="email"
                    placeholder="exemple@email.com"
                    value={form.email}
                    onChange={(event) =>
                      setForm({ ...form, email: event.target.value })
                    }
                  />
                </div>

                <div className="fournisseurs-field full">
                  <label>Adresse</label>
                  <input
                    type="text"
                    placeholder="Adresse du fournisseur"
                    value={form.address}
                    onChange={(event) =>
                      setForm({ ...form, address: event.target.value })
                    }
                  />
                </div>

                <div className="fournisseurs-field full">
                  <label>Notes complémentaires</label>
                  <textarea
                    rows={3}
                    placeholder="Informations supplémentaires..."
                    value={form.notes}
                    onChange={(event) =>
                      setForm({ ...form, notes: event.target.value })
                    }
                  />
                </div>

                <div className="fournisseurs-field full">
                  <label>Statut</label>
                  <select
                    value={form.status}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        status: event.target.value as
                          | "Actif"
                          | "Inactif",
                      })
                    }
                  >
                    <option value="Actif">Actif</option>
                    <option value="Inactif">Inactif</option>
                  </select>
                </div>
              </div>

              {error && (
                <p className="fournisseurs-error">{error}</p>
              )}

              <div className="fournisseurs-modal-footer">
                <button
                  type="button"
                  className="cancel"
                  onClick={closeFormModal}
                  disabled={saving}
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  className="submit"
                  disabled={saving}
                >
                  {saving
                    ? "Enregistrement..."
                    : editingSupplier
                      ? "Enregistrer"
                      : "Ajouter le fournisseur"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Détails et historique des achats */}
      {selectedSupplier && (
        <div
          className="fournisseurs-overlay"
          onClick={() => setSelectedSupplier(null)}
        >
          <div
            className="fournisseurs-modal fournisseurs-detail-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="fournisseurs-modal-header">
              <div>
                <h3>Détails du fournisseur</h3>
                <p>Informations générales et suivi des achats.</p>
              </div>

              <button
                type="button"
                className="close"
                onClick={() => setSelectedSupplier(null)}
              >
                <X size={17} />
              </button>
            </div>

            <div className="fournisseurs-detail">
              <div className="fournisseurs-detail-title">
                <div className="fournisseurs-detail-avatar">
                  <Building2 size={15} />
                </div>

                <div>
                  <strong>{selectedSupplier.name}</strong>
                  <span
                    className={`fournisseurs-status ${
                      selectedSupplier.status === "Actif"
                        ? "active"
                        : "inactive"
                    }`}
                  >
                    {selectedSupplier.status}
                  </span>
                </div>
              </div>

              <div className="fournisseurs-detail-info">
                <div>
                  <Phone size={15} />
                  <span>{selectedSupplier.phone || "Téléphone non renseigné"}</span>
                </div>

                <div>
                  <Users size={15} />
                  <span>
                    {selectedSupplier.contact ||
                      "Contact non renseigné"}
                  </span>
                </div>

                <div>
                  <Mail size={15} />
                  <span>
                    {selectedSupplier.email || "E-mail non renseigné"}
                  </span>
                </div>

                <div>
                  <MapPin size={15} />
                  <span>
                    {selectedSupplier.address ||
                      "Adresse non renseignée"}
                  </span>
                </div>
              </div>

              {selectedSupplier.notes && (
                <div className="fournisseurs-detail-notes">
                  <strong>Notes</strong>
                  <p>{selectedSupplier.notes}</p>
                </div>
              )}

              <div className="fournisseurs-purchase-history">
                <div>
                  <Package size={16} />
                  <strong>Historique des achats</strong>
                </div>

                {loadingPurchases ? (
                  <p>Chargement de l'historique...</p>
                ) : purchaseHistory.length === 0 ? (
                  <p>
                    Aucun achat enregistré pour le moment. Les achats
                    effectués auprès de ce fournisseur apparaîtront ici.
                  </p>
                ) : (
                  <div className="fournisseurs-purchase-list">
                    {purchaseHistory.map((purchase) => (
                      <div
                        className="fournisseurs-purchase-item"
                        key={purchase.id}
                      >
                        <div>
                          <strong>{purchase.reference}</strong>
                          <span>{formatDate(purchase.purchase_date)}</span>
                        </div>

                        <div>
                          <strong>{formatAmount(purchase.total)}</strong>
                          <span>
                            {getStatusLabel(purchase.status)}
                          </span>
                        </div>

                        <div className="fournisseurs-purchase-products">
                          {purchase.items.map((item, index) => (
                            <p key={`${purchase.id}-${index}`}>
                              {item.productName} — {item.quantity}{" "}
                              {item.unit} × {formatAmount(item.unitCost)}
                            </p>
                          ))}
                        </div>

                        {purchase.notes && (
                          <p className="fournisseurs-purchase-notes">
                            {purchase.notes}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="fournisseurs-modal-footer">
              <button
                type="button"
                className="cancel"
                onClick={() => setSelectedSupplier(null)}
              >
                Fermer
              </button>

              {isAdmin && (
                <button
                  type="button"
                  className="submit"
                  onClick={() => {
                    const supplier = selectedSupplier;
                    setSelectedSupplier(null);
                    openEditModal(supplier);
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
    </div>
  );
}

export default Fournisseurs;
