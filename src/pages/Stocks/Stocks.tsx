
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Search,
  Package,
  Boxes,
  CircleCheck,
  CircleAlert,
  Eye,
  X,
  ArrowDownToLine,
  ArrowUpFromLine,
  History,
  Layers3,
  Plus,
  Minus,
  Save,
  Lock,
  Unlock,
} from "lucide-react";

import { supabase } from "../../lib/supabase";
import { useAuth } from "../../contexts/AuthContext";
import "./Stocks.scss";

type StockLot = {
  id: string;
  reference: string;
  supplier: string;
  purchaseDate: string;
  initialQuantity: number;
  remainingQuantity: number;
  unitCost: number;
};

type StockProduct = {
  id: string;
  reference: string;
  name: string;
  unit: string;
  lots: StockLot[];
};

type StockMovement = {
  id: string;
  reference: string;
  date: string;
  product: string;
  unit: string;
  type: "Entrée" | "Sortie" | "Ajustement" | "Retour";
  quantity: number;
  reason: string;
};

type StockMobilization = {
  id: string;
  productId: string;
  productName: string;
  reference: string;
  unit: string;
  quantity: number;
  remainingQuantity: number;
  reason: string;
  createdAt: string;
  status: "active" | "released";
};

type MobilizationHistory = {
  id: string;
  productId: string;
  productName: string;
  movementType: "mobilize" | "demobilize";
  quantity: number;
  reason: string;
  createdAt: string;
};

type StockStatus = "Disponible" | "Rupture";

function formatNumber(value: number) {
  return new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 3,
  }).format(value);
}

function formatPrice(value: number) {
  return `${formatNumber(value)} Ar`;
}

function formatDate(value: string) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("fr-FR");
}

function getStockQuantity(product: StockProduct) {
  return product.lots.reduce(
    (total, lot) => total + lot.remainingQuantity,
    0
  );
}

function getStockStatus(quantity: number): StockStatus {
  return quantity > 0 ? "Disponible" : "Rupture";
}

function Stocks() {
  const { isAdmin } = useAuth();

  const [products, setProducts] = useState<StockProduct[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [mobilizations, setMobilizations] = useState<StockMobilization[]>([]);
  const [mobilizationHistory, setMobilizationHistory] = useState<
    MobilizationHistory[]
  >([]);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("Tous");

  const [selectedProduct, setSelectedProduct] =
    useState<StockProduct | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Mouvement manuel
  const [isMovementModalOpen, setIsMovementModalOpen] = useState(false);
  const [movementDirection, setMovementDirection] = useState<"entry" | "exit">(
    "entry"
  );
  const [movementProductId, setMovementProductId] = useState("");
  const [movementQuantity, setMovementQuantity] = useState("");
  const [movementReasonType, setMovementReasonType] = useState("Don reçu");
  const [movementNote, setMovementNote] = useState("");
  const [savingMovement, setSavingMovement] = useState(false);

  // Mobilisation
  const [isMobilizationModalOpen, setIsMobilizationModalOpen] =
    useState(false);
  const [mobilizationProductId, setMobilizationProductId] = useState("");
  const [mobilizationQuantity, setMobilizationQuantity] = useState("");
  const [mobilizationReason, setMobilizationReason] = useState("");
  const [savingMobilization, setSavingMobilization] = useState(false);

  // Démobilisation
  const [isDemobilizationModalOpen, setIsDemobilizationModalOpen] =
    useState(false);
  const [selectedMobilization, setSelectedMobilization] =
    useState<StockMobilization | null>(null);
  const [demobilizationQuantity, setDemobilizationQuantity] = useState("");
  const [demobilizationReason, setDemobilizationReason] = useState("");
  const [savingDemobilization, setSavingDemobilization] = useState(false);

  // Chargement des données
  const loadStocks = async () => {
    setLoading(true);
    setError("");

    try {
      const [
        productsResult,
        lotsResult,
        movementsResult,
        mobilizationsResult,
        historyResult,
      ] = await Promise.all([
        supabase
          .from("products")
          .select("id, reference, name, unit")
          .order("name"),

        supabase
          .from("stock_lots")
          .select(`
            id,
            purchase_item_id,
            product_id,
            received_quantity,
            remaining_quantity,
            unit_cost,
            received_at,
            supplier_purchase_items (
              purchase_id,
              supplier_purchases (
                reference,
                suppliers (
                  name
                )
              )
            )
          `)
          .order("received_at", { ascending: true }),

        supabase
          .from("stock_movements")
          .select(`
            id,
            product_id,
            movement_type,
            quantity,
            reason,
            created_at,
            products (
              name,
              reference,
              unit
            )
          `)
          .order("created_at", { ascending: false })
          .limit(10),

        supabase
          .from("stock_mobilizations")
          .select(`
            id,
            product_id,
            quantity,
            remaining_quantity,
            reason,
            created_at,
            products (
              name,
              reference,
              unit
            )
          `)
          .order("created_at", { ascending: false }),

        supabase
          .from("stock_mobilization_history")
          .select(`
            id,
            product_id,
            movement_type,
            quantity,
            reason,
            created_at,
            products (
              name
            )
          `)
          .order("created_at", { ascending: false })
          .limit(30),
      ]);

      if (productsResult.error) {
        throw new Error(
          "Impossible de charger les produits : " +
            productsResult.error.message
        );
      }

      if (lotsResult.error) {
        throw new Error(
          "Impossible de charger les lots : " + lotsResult.error.message
        );
      }

      if (movementsResult.error) {
        throw new Error(
          "Impossible de charger les mouvements : " +
            movementsResult.error.message
        );
      }

      if (mobilizationsResult.error) {
        throw new Error(
          "Impossible de charger les stocks mobilisés : " +
            mobilizationsResult.error.message
        );
      }

      if (historyResult.error) {
        throw new Error(
          "Impossible de charger l'historique : " +
            historyResult.error.message
        );
      }

      const formattedProducts: StockProduct[] = (
        productsResult.data ?? []
      ).map((product) => ({
        id: product.id,
        reference: product.reference,
        name: product.name,
        unit: product.unit,
        lots: [],
      }));

      // Association des lots aux produits
      (lotsResult.data ?? []).forEach((lot) => {
        const product = formattedProducts.find(
          (item) => item.id === lot.product_id
        );

        if (!product) return;

        const purchaseItem = Array.isArray(lot.supplier_purchase_items)
          ? lot.supplier_purchase_items[0]
          : lot.supplier_purchase_items;

        const purchase = purchaseItem
          ? Array.isArray(purchaseItem.supplier_purchases)
            ? purchaseItem.supplier_purchases[0]
            : purchaseItem.supplier_purchases
          : null;

        const supplier = purchase
          ? Array.isArray(purchase.suppliers)
            ? purchase.suppliers[0]
            : purchase.suppliers
          : null;

        product.lots.push({
          id: lot.id,
          reference: purchase?.reference ?? "MANUEL",
          supplier:
            supplier?.name ??
            (lot.purchase_item_id ? "—" : "Entrée manuelle"),
          purchaseDate: lot.received_at,
          initialQuantity: Number(lot.received_quantity),
          remainingQuantity: Number(lot.remaining_quantity),
          unitCost: Number(lot.unit_cost),
        });
      });

      // Historique des mouvements
      const formattedMovements: StockMovement[] = (
        movementsResult.data ?? []
      ).map((movement) => {
        const product = Array.isArray(movement.products)
          ? movement.products[0]
          : movement.products;

        const movementTypes: Record<string, StockMovement["type"]> = {
          entry: "Entrée",
          exit: "Sortie",
          adjustment: "Ajustement",
          return: "Retour",
        };

        return {
          id: movement.id,
          reference: product?.reference ?? "—",
          date: movement.created_at,
          product: product?.name ?? "Produit inconnu",
          unit: product?.unit ?? "kg",
          type: movementTypes[movement.movement_type] ?? "Ajustement",
          quantity: Number(movement.quantity),
          reason: movement.reason ?? "—",
        };
      });

      // Stocks mobilisés
      const formattedMobilizations: StockMobilization[] = (
        mobilizationsResult.data ?? []
      ).map((item) => {
        const product = Array.isArray(item.products)
          ? item.products[0]
          : item.products;

        const remainingQuantity = Number(item.remaining_quantity);

        return {
          id: item.id,
          productId: item.product_id,
          productName: product?.name ?? "Produit inconnu",
          reference: product?.reference ?? "—",
          unit: product?.unit ?? "kg",
          quantity: Number(item.quantity),
          remainingQuantity,
          reason: item.reason,
          createdAt: item.created_at,

          // Le solde restant est la source de vérité.
          status: remainingQuantity > 0 ? "active" : "released",
        };
      });

      // Historique des mobilisations
      const formattedHistory: MobilizationHistory[] = (
        historyResult.data ?? []
      ).map((item) => {
        const product = Array.isArray(item.products)
          ? item.products[0]
          : item.products;

        return {
          id: item.id,
          productId: item.product_id,
          productName: product?.name ?? "Produit inconnu",
          movementType:
            item.movement_type === "demobilize"
              ? "demobilize"
              : "mobilize",
          quantity: Number(item.quantity),
          reason: item.reason ?? "—",
          createdAt: item.created_at,
        };
      });

      setProducts(formattedProducts);
      setMovements(formattedMovements);
      setMobilizations(formattedMobilizations);
      setMobilizationHistory(formattedHistory);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Une erreur inattendue est survenue."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadStocks();
  }, []);

  // Calcul des stocks physiques, mobilisés et disponibles
  const stockData = useMemo(() => {
    return products.map((product) => {
      const physicalQuantity = getStockQuantity(product);

      const mobilizedQuantity = mobilizations
        .filter(
          (item) =>
            item.productId === product.id &&
            item.remainingQuantity > 0
        )
        .reduce((total, item) => total + item.remainingQuantity, 0);

      const quantity = Math.max(
        0,
        physicalQuantity - mobilizedQuantity
      );

      return {
        ...product,
        physicalQuantity,
        mobilizedQuantity,
        quantity,
        activeLots: product.lots.filter(
          (lot) => lot.remainingQuantity > 0
        ).length,
        status: getStockStatus(quantity),
      };
    });
  }, [products, mobilizations]);

  const filteredProducts = stockData.filter((product) => {
    const searchValue = search.toLowerCase();

    const matchesSearch =
      product.name.toLowerCase().includes(searchValue) ||
      product.reference.toLowerCase().includes(searchValue);

    const matchesStatus =
      statusFilter === "Tous" || product.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const totalProducts = products.length;

  const availableProducts = stockData.filter(
    (product) => product.quantity > 0
  ).length;

  // const outOfStockProducts = stockData.filter(
  //   (product) => product.quantity === 0
  // ).length;

  const totalQuantity = stockData.reduce(
    (total, product) =>
      product.unit === "kg" ? total + product.quantity : total,
    0
  );

  const totalMobilized = stockData.reduce(
    (total, product) =>
      product.unit === "kg"
        ? total + product.mobilizedQuantity
        : total,
    0
  );

  const sortedLots = selectedProduct
    ? [...selectedProduct.lots].sort((a, b) =>
        a.purchaseDate.localeCompare(b.purchaseDate)
      )
    : [];

  const selectedMovementStock = stockData.find(
    (product) => product.id === movementProductId
  );

  const selectedMobilizationStock = stockData.find(
    (product) => product.id === mobilizationProductId
  );

  // Ouverture du formulaire de mouvement manuel
  const openMovementModal = (direction: "entry" | "exit") => {
    setMovementDirection(direction);
    setMovementProductId(products[0]?.id ?? "");
    setMovementQuantity("");
    setMovementReasonType(
      direction === "entry" ? "Don reçu" : "Perte / gaspillage"
    );
    setMovementNote("");
    setError("");
    setIsMovementModalOpen(true);
  };

  // Enregistrement d'une entrée ou sortie manuelle
  const handleStockMovement = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    const quantity = Number(movementQuantity);

    if (
      !movementProductId ||
      !Number.isFinite(quantity) ||
      quantity <= 0
    ) {
      setError("Sélectionne un produit et une quantité valide.");
      return;
    }

    const selected = products.find(
      (product) => product.id === movementProductId
    );

    if (!selected) return;

    const available =
      stockData.find((item) => item.id === selected.id)?.quantity ?? 0;

    if (movementDirection === "exit" && quantity > available) {
      setError(
        `Stock insuffisant. Disponible : ${formatNumber(
          available
        )} ${selected.unit}.`
      );
      return;
    }

    const reason = movementNote.trim()
      ? `${movementReasonType} — ${movementNote.trim()}`
      : movementReasonType;

    setSavingMovement(true);
    setError("");

    try {
      const { error: movementError } = await supabase.rpc(
        "register_manual_stock_movement",
        {
          p_product_id: movementProductId,
          p_movement_type: movementDirection,
          p_quantity: quantity,
          p_unit_cost: 0,
          p_reason: reason,
        }
      );

      if (movementError) {
        throw new Error(movementError.message);
      }

      setIsMovementModalOpen(false);
      await loadStocks();
    } catch (movementError) {
      setError(
        "Impossible d'enregistrer le mouvement : " +
          (movementError instanceof Error
            ? movementError.message
            : "Erreur inconnue.")
      );
    } finally {
      setSavingMovement(false);
    }
  };

  // Ouverture du formulaire de mobilisation
  const openMobilizationModal = () => {
    const firstAvailable = stockData.find(
      (product) => product.quantity > 0
    );

    setMobilizationProductId(firstAvailable?.id ?? "");
    setMobilizationQuantity("");
    setMobilizationReason("");
    setError("");
    setIsMobilizationModalOpen(true);
  };

  // Mobiliser une quantité
  const handleMobilization = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    const quantity = Number(mobilizationQuantity);
    const reason = mobilizationReason.trim();

    if (
      !mobilizationProductId ||
      !Number.isFinite(quantity) ||
      quantity <= 0 ||
      !reason
    ) {
      setError("Renseigne le produit, la quantité et le motif.");
      return;
    }

    const available =
      stockData.find(
        (product) => product.id === mobilizationProductId
      )?.quantity ?? 0;

    if (quantity > available) {
      setError(
        `Quantité supérieure au stock disponible : ${formatNumber(
          available
        )}.`
      );
      return;
    }

    setSavingMobilization(true);
    setError("");

    try {
      const { error: mobilizationError } = await supabase.rpc(
        "mobilize_stock",
        {
          p_product_id: mobilizationProductId,
          p_quantity: quantity,
          p_reason: reason,
        }
      );

      if (mobilizationError) {
        throw new Error(mobilizationError.message);
      }

      setIsMobilizationModalOpen(false);
      await loadStocks();
    } catch (mobilizationError) {
      setError(
        "Impossible de mobiliser le stock : " +
          (mobilizationError instanceof Error
            ? mobilizationError.message
            : "Erreur inconnue.")
      );
    } finally {
      setSavingMobilization(false);
    }
  };

  // Ouverture du formulaire de démobilisation
  const openDemobilizationModal = (
    mobilization: StockMobilization
  ) => {
    setSelectedMobilization(mobilization);
    setDemobilizationQuantity(
      String(mobilization.remainingQuantity)
    );
    setDemobilizationReason("");
    setError("");
    setIsDemobilizationModalOpen(true);
  };

  // Démobilisation partielle ou totale
  const handleDemobilization = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (!selectedMobilization) return;

    const quantity = Number(demobilizationQuantity);

    if (
      !Number.isFinite(quantity) ||
      quantity <= 0 ||
      quantity > selectedMobilization.remainingQuantity
    ) {
      setError("La quantité à libérer est invalide.");
      return;
    }

    setSavingDemobilization(true);
    setError("");

    try {
      const { error: demobilizationError } = await supabase.rpc(
        "demobilize_stock",
        {
          p_mobilization_id: selectedMobilization.id,
          p_quantity: quantity,
          p_reason: demobilizationReason.trim() || null,
        }
      );

      if (demobilizationError) {
        throw new Error(demobilizationError.message);
      }

      setIsDemobilizationModalOpen(false);
      setSelectedMobilization(null);
      await loadStocks();
    } catch (demobilizationError) {
      setError(
        "Impossible de libérer le stock : " +
          (demobilizationError instanceof Error
            ? demobilizationError.message
            : "Erreur inconnue.")
      );
    } finally {
      setSavingDemobilization(false);
    }
  };

  return (
    <div className="stocks">
      {/* EN-TÊTE */}
      <div className="stocks-header">
        <div>
          <h2>Gestion des stocks</h2>
          <p>
            Suivez les quantités disponibles et les mouvements de vos produits.
          </p>
        </div>

        {isAdmin && (
          <div className="stocks-header-actions">
            <button
              type="button"
              className="stocks-entry-button"
              onClick={() => openMovementModal("entry")}
            >
              <Plus size={14} />
              Entrée manuelle
            </button>

            <button
              type="button"
              className="stocks-exit-button"
              onClick={() => openMovementModal("exit")}
            >
              <Minus size={14} />
              Sortie manuelle
            </button>

            <button
              type="button"
              className="stocks-entry-button"
              onClick={openMobilizationModal}
            >
              <Lock size={14} />
              Mobiliser du stock
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="stocks-error" role="alert">
          {error}
        </div>
      )}

      {/* CARTES STATISTIQUES */}
      <div className="stocks-cards">
        <div className="stocks-card">
          <div className="stocks-card-icon">
            <Package size={18} />
          </div>
          <div>
            <span>Produits suivis</span>
            <strong>{totalProducts}</strong>
          </div>
        </div>

        <div className="stocks-card">
          <div className="stocks-card-icon">
            <Boxes size={18} />
          </div>
          <div>
            <span>Stock disponible (kg)</span>
            <strong>{formatNumber(totalQuantity)} kg</strong>
          </div>
        </div>

        <div className="stocks-card">
          <div className="stocks-card-icon active">
            <CircleCheck size={18} />
          </div>
          <div>
            <span>Produits disponibles</span>
            <strong>{availableProducts}</strong>
          </div>
        </div>

        <div className="stocks-card">
          <div className="stocks-card-icon inactive">
            <CircleAlert size={18} />
          </div>
          <div>
            <span>Stock mobilisé (kg)</span>
            <strong>{formatNumber(totalMobilized)} kg</strong>
          </div>
        </div>
      </div>

      {/* ÉTAT DU STOCK */}
      <div className="stocks-content">
        <div className="stocks-section-header">
          <div>
            <h3>État du stock</h3>
            <p>
              Stock physique, quantité mobilisée et quantité réellement disponible.
            </p>
          </div>

          <span className="stocks-fifo">
            <Layers3 size={13} />
            Gestion FIFO
          </span>
        </div>

        <div className="stocks-toolbar">
          <div className="stocks-search">
            <Search size={14} />
            <input
              type="text"
              placeholder="Rechercher un produit..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="Tous">Tous les stocks</option>
            <option value="Disponible">Disponible</option>
            <option value="Rupture">En rupture</option>
          </select>
        </div>

        <div className="stocks-table-container">
          <table className="stocks-table">
            <thead>
              <tr>
                <th>Produit</th>
                <th>Référence</th>
                <th>Stock physique</th>
                <th>Stock mobilisé</th>
                <th>Stock disponible</th>
                <th>Lots actifs</th>
                <th>État</th>
                <th>Détails</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="stocks-empty">
                    Chargement des stocks...
                  </td>
                </tr>
              ) : filteredProducts.length > 0 ? (
                filteredProducts.map((product) => (
                  <tr key={product.id}>
                    <td>
                      <div className="stocks-product">
                        <div className="stocks-product-icon">
                          <Package size={15} />
                        </div>
                        <strong>{product.name}</strong>
                      </div>
                    </td>

                    <td className="stocks-reference">
                      {product.reference}
                    </td>

                    <td className="stocks-quantity">
                      {formatNumber(product.physicalQuantity)} {product.unit}
                    </td>

                    <td className="stocks-quantity">
                      {formatNumber(product.mobilizedQuantity)} {product.unit}
                    </td>

                    <td className="stocks-quantity">
                      {formatNumber(product.quantity)} {product.unit}
                    </td>

                    <td>{product.activeLots}</td>

                    <td>
                      <span
                        className={`stocks-status ${
                          product.status === "Disponible"
                            ? "available"
                            : "empty"
                        }`}
                      >
                        {product.status}
                      </span>
                    </td>

                    <td>
                      <button
                        type="button"
                        className="stocks-view"
                        title="Voir les lots"
                        onClick={() => setSelectedProduct(product)}
                      >
                        <Eye size={14} />
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="stocks-empty">
                    Aucun produit ne correspond à votre recherche.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="stocks-table-footer">
          <span>
            {filteredProducts.length} produit(s) affiché(s) sur {totalProducts}
          </span>
          <span>
            Quantités exprimées dans l'unité de chaque produit
          </span>
        </div>
      </div>

      {/* STOCKS MOBILISÉS */}
      <div className="stocks-content">
        <div className="stocks-section-header">
          <div>
            <h3>Stocks mobilisés</h3>
            <p>
              Quantités physiquement présentes mais temporairement indisponibles.
            </p>
          </div>
          <div className="stocks-history-icon">
            <Lock size={16} />
          </div>
        </div>

        <div className="stocks-table-container">
          <table className="stocks-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Produit</th>
                <th>Quantité initiale</th>
                <th>Quantité bloquée</th>
                <th>Motif</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="stocks-empty">
                    Chargement...
                  </td>
                </tr>
              ) : mobilizations.filter(
                  (item) => item.remainingQuantity > 0
                ).length > 0 ? (
                mobilizations
                  .filter((item) => item.remainingQuantity > 0)
                  .map((item) => (
                    <tr key={item.id}>
                      <td>{formatDate(item.createdAt)}</td>

                      <td>
                        <strong>{item.productName}</strong>
                        <div className="stocks-reference">
                          {item.reference}
                        </div>
                      </td>

                      <td>
                        {formatNumber(item.quantity)} {item.unit}
                      </td>

                      <td className="stocks-quantity">
                        {formatNumber(item.remainingQuantity)} {item.unit}
                      </td>

                      <td>{item.reason}</td>

                      <td>
                        {isAdmin && (
                          <button
                            type="button"
                            className="stocks-view"
                            title="Démobiliser le stock"
                            onClick={() => openDemobilizationModal(item)}
                          >
                            <Unlock size={14} />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
              ) : (
                <tr>
                  <td colSpan={6} className="stocks-empty">
                    <div className="stocks-empty-content">
                      <Lock size={18} />
                      <span>Aucun stock mobilisé actuellement.</span>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* HISTORIQUE DES MOBILISATIONS */}
      <div className="stocks-content">
        <div className="stocks-section-header">
          <div>
            <h3>Historique des mobilisations</h3>
            <p>Historique des blocages et des quantités libérées.</p>
          </div>
          <div className="stocks-history-icon">
            <History size={16} />
          </div>
        </div>

        <div className="stocks-table-container">
          <table className="stocks-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Produit</th>
                <th>Opération</th>
                <th>Quantité</th>
                <th>Motif</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="stocks-empty">
                    Chargement de l'historique...
                  </td>
                </tr>
              ) : mobilizationHistory.length > 0 ? (
                mobilizationHistory.map((item) => (
                  <tr key={item.id}>
                    <td>{formatDate(item.createdAt)}</td>
                    <td>{item.productName}</td>

                    <td>
                      <span
                        className={`stocks-movement ${
                          item.movementType === "mobilize"
                            ? "exit"
                            : "entry"
                        }`}
                      >
                        {item.movementType === "mobilize" ? (
                          <Lock size={12} />
                        ) : (
                          <Unlock size={12} />
                        )}

                        {item.movementType === "mobilize"
                          ? "Mobilisation"
                          : "Démobilisation"}
                      </span>
                    </td>

                    <td className="stocks-quantity">
                      {formatNumber(item.quantity)}
                    </td>

                    <td>{item.reason}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="stocks-empty">
                    Aucun historique disponible.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* DERNIERS MOUVEMENTS */}
      <div className="stocks-content">
        <div className="stocks-section-header">
          <div>
            <h3>Derniers mouvements</h3>
            <p>Historique des entrées et sorties réelles de stock.</p>
          </div>
          <div className="stocks-history-icon">
            <History size={16} />
          </div>
        </div>

        <div className="stocks-table-container">
          <table className="stocks-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Référence</th>
                <th>Produit</th>
                <th>Type</th>
                <th>Quantité</th>
                <th>Motif</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="stocks-empty">
                    Chargement des mouvements...
                  </td>
                </tr>
              ) : movements.length > 0 ? (
                movements.map((movement) => (
                  <tr key={movement.id}>
                    <td>{formatDate(movement.date)}</td>
                    <td className="stocks-reference">
                      {movement.reference}
                    </td>
                    <td>{movement.product}</td>

                    <td>
                      <span
                        className={`stocks-movement ${
                          movement.type === "Entrée"
                            ? "entry"
                            : movement.type === "Sortie"
                              ? "exit"
                              : "adjustment"
                        }`}
                      >
                        {movement.type === "Entrée" && (
                          <ArrowDownToLine size={12} />
                        )}
                        {movement.type === "Sortie" && (
                          <ArrowUpFromLine size={12} />
                        )}
                        {(movement.type === "Ajustement" ||
                          movement.type === "Retour") && (
                          <History size={12} />
                        )}
                        {movement.type}
                      </span>
                    </td>

                    <td className="stocks-quantity">
                      {movement.type === "Sortie" ? "−" : "+"}
                      {formatNumber(movement.quantity)} {movement.unit}
                    </td>

                    <td>{movement.reason}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="stocks-empty">
                    <div className="stocks-empty-content">
                      <History size={18} />
                      <span>Aucun mouvement de stock enregistré.</span>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL ENTRÉE / SORTIE MANUELLE */}
      {isAdmin && isMovementModalOpen && (
        <div
          className="stocks-overlay"
          onClick={() =>
            !savingMovement && setIsMovementModalOpen(false)
          }
        >
          <form
            className="stocks-modal stocks-movement-modal"
            onClick={(event) => event.stopPropagation()}
            onSubmit={handleStockMovement}
          >
            <div className="stocks-modal-header">
              <div>
                <h3>
                  {movementDirection === "entry"
                    ? "Entrée manuelle de stock"
                    : "Sortie manuelle de stock"}
                </h3>
                <span>
                  {movementDirection === "entry"
                    ? "Ajouter une quantité sans créer d'achat fournisseur."
                    : "Retirer une quantité disponible selon la méthode FIFO."}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setIsMovementModalOpen(false)}
                aria-label="Fermer"
                disabled={savingMovement}
              >
                <X size={16} />
              </button>
            </div>

            <div className="stocks-modal-body">
              <div className="stocks-form-field">
                <label htmlFor="stock-movement-product">Produit</label>
                <select
                  id="stock-movement-product"
                  value={movementProductId}
                  onChange={(event) =>
                    setMovementProductId(event.target.value)
                  }
                  required
                >
                  <option value="">Sélectionner un produit</option>
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="stocks-form-field">
                <label htmlFor="stock-movement-quantity">Quantité</label>
                <input
                  id="stock-movement-quantity"
                  type="number"
                  min="0.001"
                  step="0.001"
                  max={
                    movementDirection === "exit"
                      ? selectedMovementStock?.quantity
                      : undefined
                  }
                  value={movementQuantity}
                  onChange={(event) =>
                    setMovementQuantity(event.target.value)
                  }
                  placeholder="Ex. 3"
                  required
                />
                {movementDirection === "exit" && (
                  <span className="stocks-form-info">
                    Disponible :{" "}
                    {formatNumber(selectedMovementStock?.quantity ?? 0)}{" "}
                    {selectedMovementStock?.unit ?? ""}
                  </span>
                )}
              </div>

              <div className="stocks-form-field">
                <label htmlFor="stock-movement-reason">Motif</label>
                <select
                  id="stock-movement-reason"
                  value={movementReasonType}
                  onChange={(event) =>
                    setMovementReasonType(event.target.value)
                  }
                >
                  {movementDirection === "entry" ? (
                    <>
                      <option>Don reçu</option>
                      <option>Stock initial</option>
                      <option>Correction positive</option>
                    </>
                  ) : (
                    <>
                      <option>Perte / gaspillage</option>
                      <option>Produit abîmé</option>
                      <option>Usage personnel</option>
                      <option>Don offert</option>
                      <option>Correction négative</option>
                      <option>Autre sortie</option>
                    </>
                  )}
                </select>
              </div>

              <div className="stocks-form-field">
                <label htmlFor="stock-movement-note">
                  Commentaire (facultatif)
                </label>
                <textarea
                  id="stock-movement-note"
                  rows={3}
                  value={movementNote}
                  onChange={(event) =>
                    setMovementNote(event.target.value)
                  }
                  placeholder="Précision sur le mouvement..."
                />
              </div>

              {movementDirection === "entry" ? (
                <p className="stocks-form-info">
                  Cette entrée augmente le stock sans créer d'achat ni de
                  dette fournisseur. Coût enregistré : 0 Ar.
                </p>
              ) : (
                <p className="stocks-form-info warning">
                  Cette sortie diminue le stock disponible. Les quantités
                  mobilisées restent protégées.
                </p>
              )}
            </div>

            <div className="stocks-modal-footer stocks-form-footer">
              <button
                type="button"
                onClick={() => setIsMovementModalOpen(false)}
                disabled={savingMovement}
              >
                Annuler
              </button>

              <button
                type="submit"
                className="stocks-submit-button"
                disabled={
                  savingMovement ||
                  !movementProductId ||
                  !movementQuantity ||
                  Number(movementQuantity) <= 0 ||
                  (movementDirection === "exit" &&
                    Number(movementQuantity) >
                      (selectedMovementStock?.quantity ?? 0))
                }
              >
                <Save size={13} />
                {savingMovement ? "Enregistrement..." : "Enregistrer"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL MOBILISATION */}
      {isAdmin && isMobilizationModalOpen && (
        <div
          className="stocks-overlay"
          onClick={() =>
            !savingMobilization &&
            setIsMobilizationModalOpen(false)
          }
        >
          <form
            className="stocks-modal stocks-movement-modal"
            onClick={(event) => event.stopPropagation()}
            onSubmit={handleMobilization}
          >
            <div className="stocks-modal-header">
              <div>
                <h3>Mobiliser du stock</h3>
                <span>
                  Bloquer une quantité sans la retirer physiquement du stock.
                </span>
              </div>

              <button
                type="button"
                onClick={() => setIsMobilizationModalOpen(false)}
                disabled={savingMobilization}
                aria-label="Fermer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="stocks-modal-body">
              <div className="stocks-form-field">
                <label htmlFor="mobilization-product">Produit</label>
                <select
                  id="mobilization-product"
                  value={mobilizationProductId}
                  onChange={(event) => {
                    setMobilizationProductId(event.target.value);
                    setMobilizationQuantity("");
                  }}
                  required
                >
                  <option value="">Sélectionner un produit</option>
                  {stockData
                    .filter((product) => product.quantity > 0)
                    .map((product) => (
                      <option key={product.id} value={product.id}>
                        {product.name} — disponible :{" "}
                        {formatNumber(product.quantity)} {product.unit}
                      </option>
                    ))}
                </select>
              </div>

              <div className="stocks-form-field">
                <label htmlFor="mobilization-quantity">
                  Quantité à mobiliser
                </label>
                <input
                  id="mobilization-quantity"
                  type="number"
                  min="0.001"
                  step="0.001"
                  max={selectedMobilizationStock?.quantity}
                  value={mobilizationQuantity}
                  onChange={(event) =>
                    setMobilizationQuantity(event.target.value)
                  }
                  placeholder="Ex. 10"
                  required
                />
                <span className="stocks-form-info">
                  Disponible :{" "}
                  {formatNumber(selectedMobilizationStock?.quantity ?? 0)}{" "}
                  {selectedMobilizationStock?.unit ?? ""}
                </span>
              </div>

              <div className="stocks-form-field">
                <label htmlFor="mobilization-reason">
                  Motif de mobilisation
                </label>
                <textarea
                  id="mobilization-reason"
                  rows={3}
                  value={mobilizationReason}
                  onChange={(event) =>
                    setMobilizationReason(event.target.value)
                  }
                  placeholder="Explique pourquoi ce stock doit être bloqué..."
                  required
                />
              </div>

              <p className="stocks-form-info warning">
                La quantité reste physiquement présente, mais elle ne pourra
                plus être utilisée pour les ventes ou les sorties manuelles.
                Elle ne sera disponible qu'après démobilisation.
              </p>
            </div>

            <div className="stocks-modal-footer stocks-form-footer">
              <button
                type="button"
                onClick={() => setIsMobilizationModalOpen(false)}
                disabled={savingMobilization}
              >
                Annuler
              </button>

              <button
                type="submit"
                className="stocks-submit-button"
                disabled={
                  savingMobilization ||
                  !mobilizationProductId ||
                  !mobilizationQuantity ||
                  Number(mobilizationQuantity) <= 0 ||
                  Number(mobilizationQuantity) >
                    (selectedMobilizationStock?.quantity ?? 0) ||
                  !mobilizationReason.trim()
                }
              >
                <Lock size={13} />
                {savingMobilization ? "Mobilisation..." : "Mobiliser"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL DÉMOBILISATION */}
      {isAdmin &&
        isDemobilizationModalOpen &&
        selectedMobilization && (
          <div
            className="stocks-overlay"
            onClick={() =>
              !savingDemobilization &&
              setIsDemobilizationModalOpen(false)
            }
          >
            <form
              className="stocks-modal stocks-movement-modal"
              onClick={(event) => event.stopPropagation()}
              onSubmit={handleDemobilization}
            >
              <div className="stocks-modal-header">
                <div>
                  <h3>Libérer du stock</h3>
                  <span>{selectedMobilization.productName}</span>
                </div>

                <button
                  type="button"
                  onClick={() => setIsDemobilizationModalOpen(false)}
                  disabled={savingDemobilization}
                  aria-label="Fermer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="stocks-modal-body">
                <p className="stocks-form-info">
                  Quantité actuellement bloquée :{" "}
                  <strong>
                    {formatNumber(
                      selectedMobilization.remainingQuantity
                    )}{" "}
                    {selectedMobilization.unit}
                  </strong>
                </p>

                <div className="stocks-form-field">
                  <label htmlFor="demobilization-quantity">
                    Quantité à libérer
                  </label>
                  <input
                    id="demobilization-quantity"
                    type="number"
                    min="0.001"
                    step="0.001"
                    max={selectedMobilization.remainingQuantity}
                    value={demobilizationQuantity}
                    onChange={(event) =>
                      setDemobilizationQuantity(event.target.value)
                    }
                    required
                  />
                </div>

                <div className="stocks-form-field">
                  <label htmlFor="demobilization-reason">
                    Commentaire (facultatif)
                  </label>
                  <textarea
                    id="demobilization-reason"
                    rows={3}
                    value={demobilizationReason}
                    onChange={(event) =>
                      setDemobilizationReason(event.target.value)
                    }
                    placeholder="Précision sur la libération du stock..."
                  />
                </div>

                <p className="stocks-form-info">
                  La quantité libérée redevient immédiatement disponible.
                  Aucun mouvement physique ou financier ne sera enregistré.
                </p>
              </div>

              <div className="stocks-modal-footer stocks-form-footer">
                <button
                  type="button"
                  onClick={() => setIsDemobilizationModalOpen(false)}
                  disabled={savingDemobilization}
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  className="stocks-submit-button"
                  disabled={
                    savingDemobilization ||
                    !demobilizationQuantity ||
                    Number(demobilizationQuantity) <= 0 ||
                    Number(demobilizationQuantity) >
                      selectedMobilization.remainingQuantity
                  }
                >
                  <Unlock size={13} />
                  {savingDemobilization
                    ? "Libération..."
                    : "Libérer le stock"}
                </button>
              </div>
            </form>
          </div>
        )}

      {/* DÉTAILS DU PRODUIT ET LOTS */}
      {selectedProduct && (
        <div
          className="stocks-overlay"
          onClick={() => setSelectedProduct(null)}
        >
          <div
            className="stocks-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="stocks-modal-header">
              <div>
                <h3>{selectedProduct.name}</h3>
                <span>Référence : {selectedProduct.reference}</span>
              </div>

              <button
                type="button"
                onClick={() => setSelectedProduct(null)}
                aria-label="Fermer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="stocks-modal-body">
              {(() => {
                const currentStock = stockData.find(
                  (item) => item.id === selectedProduct.id
                );

                return (
                  <div className="stocks-detail-summary">
                    <div>
                      <span>Stock physique</span>
                      <strong>
                        {formatNumber(
                          currentStock?.physicalQuantity ?? 0
                        )}{" "}
                        {selectedProduct.unit}
                      </strong>
                    </div>

                    <div>
                      <span>Stock mobilisé</span>
                      <strong>
                        {formatNumber(
                          currentStock?.mobilizedQuantity ?? 0
                        )}{" "}
                        {selectedProduct.unit}
                      </strong>
                    </div>

                    <div>
                      <span>Stock disponible</span>
                      <strong>
                        {formatNumber(currentStock?.quantity ?? 0)}{" "}
                        {selectedProduct.unit}
                      </strong>
                    </div>
                  </div>
                );
              })()}

              <div className="stocks-fifo-note">
                <Layers3 size={15} />
                <p>
                  Les lots sont classés du plus ancien au plus récent.
                  Le stock disponible est consommé selon la méthode FIFO,
                  en préservant les quantités mobilisées.
                </p>
              </div>

              <div className="stocks-lots-title">
                <h4>Détail des lots</h4>
                <span>{sortedLots.length} lot(s)</span>
              </div>

              <div className="stocks-table-container">
                <table className="stocks-table stocks-lots-table">
                  <thead>
                    <tr>
                      <th>Lot</th>
                      <th>Date de réception</th>
                      <th>Fournisseur</th>
                      <th>Quantité restante</th>
                      <th>Coût unitaire</th>
                    </tr>
                  </thead>

                  <tbody>
                    {sortedLots.length > 0 ? (
                      sortedLots.map((lot) => (
                        <tr key={lot.id}>
                          <td className="stocks-reference">
                            {lot.reference}
                          </td>
                          <td>{formatDate(lot.purchaseDate)}</td>
                          <td>{lot.supplier}</td>
                          <td className="stocks-quantity">
                            {formatNumber(lot.remainingQuantity)}{" "}
                            {selectedProduct.unit}
                          </td>
                          <td>{formatPrice(lot.unitCost)}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={5} className="stocks-empty">
                          Aucun lot disponible pour ce produit.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="stocks-modal-footer">
              <button
                type="button"
                onClick={() => setSelectedProduct(null)}
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Stocks;
