
import { useEffect, useState, type FormEvent } from "react";
import {
  Package,
  Plus,
  Search,
  Pencil,
  Power,
  X,
  Wheat,
  Tags,
  BadgeCheck,
  Ban,
  CircleDollarSign,
  Info,
} from "lucide-react";

import { useAuth } from "../../contexts/AuthContext";
import { supabase } from "../../lib/supabase";

import "./Produits.scss";

type ProductStatus = "Actif" | "Inactif";

type Product = {
  id: string;
  reference: string;
  name: string;
  category: string;
  unit: string;
  price: number;
  description: string;
  status: ProductStatus;
};

type ProductForm = {
  name: string;
  category: string;
  unit: string;
  price: string;
  description: string;
};

const emptyForm: ProductForm = {
  name: "",
  category: "Riz parfumé",
  unit: "kg",
  price: "",
  description: "",
};

function formatPrice(price: number) {
  return new Intl.NumberFormat("fr-FR").format(price) + " Ar";
}

function Produits() {
  const { isAdmin } = useAuth();

  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("Toutes");
  const [statusFilter, setStatusFilter] = useState("Tous");

  const [showForm, setShowForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductForm>(emptyForm);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Chargement des produits depuis Supabase
  const loadProducts = async () => {
    setLoading(true);
    setError("");

    const { data, error } = await supabase
      .from("products")
      .select(
        "id, reference, name, category, unit, selling_price, description, is_active"
      )
      .order("created_at", { ascending: false });

    if (error) {
      setError("Impossible de charger les produits : " + error.message);
      setLoading(false);
      return;
    }

    const formattedProducts: Product[] = (data ?? []).map((product) => ({
      id: product.id,
      reference: product.reference,
      name: product.name,
      category: product.category ?? "Autre",
      unit: product.unit,
      price: Number(product.selling_price),
      description: product.description ?? "",
      status: product.is_active ? "Actif" : "Inactif",
    }));

    setProducts(formattedProducts);
    setLoading(false);
  };

  useEffect(() => {
    loadProducts();
  }, []);

  const activeProducts = products.filter(
    (product) => product.status === "Actif"
  ).length;

  const inactiveProducts = products.length - activeProducts;

  const categories = Array.from(
    new Set(products.map((product) => product.category))
  );

  const filteredProducts = products.filter((product) => {
    const searchValue = search.toLowerCase();

    const matchesSearch =
      product.name.toLowerCase().includes(searchValue) ||
      product.reference.toLowerCase().includes(searchValue);

    const matchesCategory =
      categoryFilter === "Toutes" ||
      product.category === categoryFilter;

    const matchesStatus =
      statusFilter === "Tous" ||
      product.status === statusFilter;

    return matchesSearch && matchesCategory && matchesStatus;
  });

  const openAddForm = () => {
    if (!isAdmin) return;

    setError("");
    setEditingProduct(null);
    setForm(emptyForm);
    setShowForm(true);
  };

  const openEditForm = (product: Product) => {
    if (!isAdmin) return;

    setError("");
    setEditingProduct(product);
    setForm({
      name: product.name,
      category: product.category,
      unit: product.unit,
      price: String(product.price),
      description: product.description,
    });
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingProduct(null);
    setForm(emptyForm);
  };

  const updateForm = (field: keyof ProductForm, value: string) => {
    if (!isAdmin) return;

    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  };

  // Génération de la prochaine référence produit
  const generateReference = () => {
    const numbers = products.map((product) => {
      const number = Number(product.reference.replace("PRD-", ""));
      return Number.isNaN(number) ? 0 : number;
    });

    const nextNumber = Math.max(0, ...numbers) + 1;

    return `PRD-${String(nextNumber).padStart(3, "0")}`;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!isAdmin || saving) return;

    const name = form.name.trim();
    const price = Number(form.price);

    if (!name || !Number.isFinite(price) || price <= 0) {
      setError("Veuillez saisir un nom et un prix de vente valide.");
      return;
    }

    const duplicate = products.some(
      (product) =>
        product.name.toLowerCase() === name.toLowerCase() &&
        product.id !== editingProduct?.id
    );

    if (duplicate) {
      setError("Un produit portant déjà ce nom existe.");
      return;
    }

    setSaving(true);
    setError("");

    const productData = {
      name,
      category: form.category,
      unit: form.unit,
      selling_price: price,
      description: form.description.trim() || null,
    };

    let result;

    if (editingProduct) {
      result = await supabase
        .from("products")
        .update(productData)
        .eq("id", editingProduct.id);
    } else {
      result = await supabase.from("products").insert({
        ...productData,
        reference: generateReference(),
        is_active: true,
      });
    }

    if (result.error) {
      setError("Erreur lors de l'enregistrement : " + result.error.message);
      setSaving(false);
      return;
    }

    await loadProducts();

    setSaving(false);
    closeForm();
  };

  // Activation ou désactivation d'un produit
  const toggleProductStatus = async (product: Product) => {
    if (!isAdmin) return;

    setError("");

    const newStatus = product.status !== "Actif";

    const { error } = await supabase
      .from("products")
      .update({ is_active: newStatus })
      .eq("id", product.id);

    if (error) {
      setError("Impossible de modifier le statut : " + error.message);
      return;
    }

    setProducts((current) =>
      current.map((item) =>
        item.id === product.id
          ? { ...item, status: newStatus ? "Actif" : "Inactif" }
          : item
      )
    );
  };

  return (
    <div className="produits">
      <div className="produits-header">
        <div>
          <h2>Produits</h2>
          <p>Consultez et gérez le catalogue de vos produits.</p>
        </div>

        {isAdmin && (
          <button
            type="button"
            className="produits-add"
            onClick={openAddForm}
          >
            <Plus size={14} />
            Ajouter un produit
          </button>
        )}
      </div>

      {error && (
        <div className="produits-error" role="alert">
          {error}
        </div>
      )}

      <div className="produits-cards">
        <div className="produits-card">
          <div className="produits-card-icon">
            <Package size={16} />
          </div>
          <div>
            <span>Total des produits</span>
            <strong>{products.length}</strong>
          </div>
        </div>

        <div className="produits-card">
          <div className="produits-card-icon active">
            <BadgeCheck size={16} />
          </div>
          <div>
            <span>Produits actifs</span>
            <strong>{activeProducts}</strong>
          </div>
        </div>

        <div className="produits-card">
          <div className="produits-card-icon inactive">
            <Ban size={16} />
          </div>
          <div>
            <span>Produits inactifs</span>
            <strong>{inactiveProducts}</strong>
          </div>
        </div>

        <div className="produits-card">
          <div className="produits-card-icon category">
            <Tags size={16} />
          </div>
          <div>
            <span>Catégories</span>
            <strong>{categories.length}</strong>
          </div>
        </div>
      </div>

      <div className="produits-content">
        <div className="produits-toolbar">
          <div className="produits-search">
            <Search size={14} />
            <input
              type="text"
              placeholder="Rechercher un produit..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <div className="produits-filters">
            <select
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
            >
              <option value="Toutes">Toutes les catégories</option>
              {categories.map((category) => (
                <option value={category} key={category}>
                  {category}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="Tous">Tous les statuts</option>
              <option value="Actif">Actifs</option>
              <option value="Inactif">Inactifs</option>
            </select>
          </div>
        </div>

        <div className="produits-table-container">
          <table className="produits-table">
            <thead>
              <tr>
                <th>Produit</th>
                <th>Référence</th>
                <th>Catégorie</th>
                <th>Prix de vente</th>
                <th>Unité</th>
                <th>Statut</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="produits-empty">
                    Chargement des produits...
                  </td>
                </tr>
              ) : filteredProducts.length > 0 ? (
                filteredProducts.map((product) => (
                  <tr key={product.id}>
                    <td>
                      <div className="produits-name">
                        <div className="produits-name-icon">
                          <Wheat size={15} />
                        </div>
                        <div>
                          <strong>{product.name}</strong>
                          {product.description && (
                            <span>{product.description}</span>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="produits-reference">
                      {product.reference}
                    </td>

                    <td>{product.category}</td>

                    <td className="produits-price">
                      {formatPrice(product.price)}
                    </td>

                    <td>{product.unit}</td>

                    <td>
                      <span
                        className={`produits-status ${
                          product.status === "Actif" ? "active" : "inactive"
                        }`}
                      >
                        {product.status}
                      </span>
                    </td>

                    <td>
                      {isAdmin && (
                        <div className="produits-actions">
                          <button
                            type="button"
                            title="Modifier le produit"
                            onClick={() => openEditForm(product)}
                          >
                            <Pencil size={14} />
                          </button>

                          <button
                            type="button"
                            title={
                              product.status === "Actif"
                                ? "Désactiver le produit"
                                : "Activer le produit"
                            }
                            onClick={() => toggleProductStatus(product)}
                          >
                            <Power size={14} />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="produits-empty">
                    Aucun produit trouvé.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="produits-table-footer">
          <span>{filteredProducts.length} produit(s) affiché(s)</span>
          <span>Les prix indiqués sont les prix de vente.</span>
        </div>
      </div>

      {isAdmin && showForm && (
        <div
          className="produits-overlay"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeForm();
          }}
        >
          <div
            className="produits-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="produits-modal-header">
              <div>
                <h3>
                  {editingProduct ? "Modifier le produit" : "Nouveau produit"}
                </h3>
                <span>
                  {editingProduct
                    ? editingProduct.reference
                    : "Ajouter un produit au catalogue"}
                </span>
              </div>

              <button type="button" onClick={closeForm}>
                <X size={17} />
              </button>
            </div>

            <form className="produits-form" onSubmit={handleSubmit}>
              <div className="produits-form-grid">
                <div className="produits-field full">
                  <label>Nom du produit *</label>
                  <input
                    type="text"
                    placeholder="Ex : Riz basmati"
                    value={form.name}
                    onChange={(event) =>
                      updateForm("name", event.target.value)
                    }
                    required
                    autoFocus
                  />
                </div>

                <div className="produits-field">
                  <label>Catégorie *</label>
                  <select
                    value={form.category}
                    onChange={(event) =>
                      updateForm("category", event.target.value)
                    }
                  >
                    <option value="Riz parfumé">Riz parfumé</option>
                    <option value="Riz spécialité">Riz spécialité</option>
                    <option value="Riz blanc">Riz blanc</option>
                    <option value="Autre">Autre</option>
                  </select>
                </div>

                <div className="produits-field">
                  <label>Unité de vente *</label>
                  <select
                    value={form.unit}
                    onChange={(event) =>
                      updateForm("unit", event.target.value)
                    }
                  >
                    <option value="kg">Kilogramme (kg)</option>
                    <option value="sac">Sac</option>
                    <option value="unité">Unité</option>
                  </select>
                </div>

                <div className="produits-field full">
                  <label>Prix de vente (Ar) *</label>
                  <div className="produits-price-input">
                    <CircleDollarSign size={15} />
                    <input
                      type="number"
                      min="1"
                      step="1"
                      placeholder="Ex : 8000"
                      value={form.price}
                      onChange={(event) =>
                        updateForm("price", event.target.value)
                      }
                      required
                    />
                    <span>Ar</span>
                  </div>
                </div>

                <div className="produits-field full">
                  <label>Description</label>
                  <textarea
                    rows={3}
                    placeholder="Courte description du produit..."
                    value={form.description}
                    onChange={(event) =>
                      updateForm("description", event.target.value)
                    }
                  />
                </div>
              </div>

              <div className="produits-form-note">
                <Info size={14} />
                <p>
                  La quantité disponible et le coût d'achat seront gérés
                  séparément dans la section Stocks.
                </p>
              </div>

              <div className="produits-modal-footer">
                <button
                  type="button"
                  className="produits-cancel"
                  onClick={closeForm}
                  disabled={saving}
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  className="produits-save"
                  disabled={saving}
                >
                  {saving
                    ? "Enregistrement..."
                    : editingProduct
                      ? "Enregistrer"
                      : "Ajouter le produit"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Produits;
