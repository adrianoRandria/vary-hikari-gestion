
import { useEffect, useMemo, useState } from "react";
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
} from "lucide-react";

import { supabase } from "../../lib/supabase";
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

type StockStatus = "Disponible" | "Rupture";

function formatNumber(value: number) {
  return new Intl.NumberFormat("fr-FR").format(value);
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
  const [products, setProducts] = useState<StockProduct[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("Tous");
  const [selectedProduct, setSelectedProduct] =
    useState<StockProduct | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Chargement des produits, des lots et des mouvements
  const loadStocks = async () => {
    setLoading(true);
    setError("");

    const [productsResult, lotsResult, movementsResult] =
      await Promise.all([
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
      ]);

    if (productsResult.error) {
      setError(
        "Impossible de charger les produits : " +
          productsResult.error.message
      );
      setLoading(false);
      return;
    }

    if (lotsResult.error) {
      setError(
        "Impossible de charger les lots : " + lotsResult.error.message
      );
      setLoading(false);
      return;
    }

    if (movementsResult.error) {
      setError(
        "Impossible de charger les mouvements : " +
          movementsResult.error.message
      );
      setLoading(false);
      return;
    }

    const formattedProducts: StockProduct[] = (productsResult.data ?? []).map(
      (product) => ({
        id: product.id,
        reference: product.reference,
        name: product.name,
        unit: product.unit,
        lots: [],
      })
    );

    // Association des lots à leurs produits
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
        reference: purchase?.reference ?? "LOT",
        supplier: supplier?.name ?? "—",
        purchaseDate: lot.received_at,
        initialQuantity: Number(lot.received_quantity),
        remainingQuantity: Number(lot.remaining_quantity),
        unitCost: Number(lot.unit_cost),
      });
    });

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

    setProducts(formattedProducts);
    setMovements(formattedMovements);
    setLoading(false);
  };

  useEffect(() => {
    loadStocks();
  }, []);

  const stockData = useMemo(() => {
    return products.map((product) => {
      const quantity = getStockQuantity(product);

      return {
        ...product,
        quantity,
        activeLots: product.lots.filter(
          (lot) => lot.remainingQuantity > 0
        ).length,
        status: getStockStatus(quantity),
      };
    });
  }, [products]);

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

  const outOfStockProducts = stockData.filter(
    (product) => product.quantity === 0
  ).length;

  // On additionne uniquement les kilogrammes pour éviter de mélanger
  // des unités différentes (kg, sacs, unités).
  const totalQuantity = stockData.reduce(
    (total, product) =>
      product.unit === "kg" ? total + product.quantity : total,
    0
  );

  const sortedLots = selectedProduct
    ? [...selectedProduct.lots].sort((a, b) =>
        a.purchaseDate.localeCompare(b.purchaseDate)
      )
    : [];

  return (
    <div className="stocks">
      <div className="stocks-header">
        <div>
          <h2>Gestion des stocks</h2>
          <p>
            Suivez les quantités disponibles et les mouvements de vos produits.
          </p>
        </div>
      </div>

      {error && (
        <div className="stocks-error" role="alert">
          {error}
        </div>
      )}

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
            <span>Stock total (kg)</span>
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
            <span>En rupture</span>
            <strong>{outOfStockProducts}</strong>
          </div>
        </div>
      </div>

      <div className="stocks-content">
        <div className="stocks-section-header">
          <div>
            <h3>État du stock</h3>
            <p>Quantités disponibles par produit</p>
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
                <th>Stock disponible</th>
                <th>Lots actifs</th>
                <th>État</th>
                <th>Détails</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="stocks-empty">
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
                  <td colSpan={6} className="stocks-empty">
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

          <span>Quantités exprimées dans l'unité de chaque produit</span>
        </div>
      </div>

      <div className="stocks-content">
        <div className="stocks-section-header">
          <div>
            <h3>Derniers mouvements</h3>
            <p>Historique des entrées et sorties de stock</p>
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
                <span>
                  Référence : {selectedProduct.reference}
                </span>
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
              <div className="stocks-detail-summary">
                <div>
                  <span>Stock disponible</span>
                  <strong>
                    {formatNumber(getStockQuantity(selectedProduct))}{" "}
                    {selectedProduct.unit}
                  </strong>
                </div>

                <div>
                  <span>Lots actifs</span>
                  <strong>
                    {
                      selectedProduct.lots.filter(
                        (lot) => lot.remainingQuantity > 0
                      ).length
                    }
                  </strong>
                </div>
              </div>

              <div className="stocks-fifo-note">
                <Layers3 size={15} />

                <p>
                  Les lots sont classés du plus ancien au plus récent.
                  Le stock est consommé selon la méthode FIFO.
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
