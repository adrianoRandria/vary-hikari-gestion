
import { useEffect, useMemo, useState } from "react";
import {
  ShoppingBag,
  Wallet,
  Package,
  Download,
  CalendarDays,
  ArrowUpRight,
  ArrowDownRight,
  BarChart3,
  CircleDollarSign,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import "./Rapports.scss";

type Period = "7 jours" | "30 jours" | "12 mois";

interface Order {
  id: string;
  reference: string;
  order_date: string;
  status: string;
  payment_status: string;
  product_total: number;
}

interface OrderItem {
  id: string;
  order_id: string;
  product_id: string;
  quantity: number;
  unit_price: number;
  line_total: number | null;
}

interface Product {
  id: string;
  name: string;
  unit: string;
  minimum_stock: number;
  is_active: boolean;
}

interface StockLot {
  product_id: string;
  remaining_quantity: number;
}

interface SalesPoint {
  label: string;
  amount: number;
}

interface TopProduct {
  name: string;
  quantity: number;
  revenue: number;
  percentage: number;
}

interface StockItem {
  name: string;
  quantity: number;
  unit: string;
  status: string;
}

const formatAmount = (amount: number) =>
  new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 2,
  }).format(amount) + " Ar";

const formatQuantity = (quantity: number) =>
  new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 2,
  }).format(quantity);

const getToday = () => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date;
};

const addDays = (date: Date, days: number) => {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
};

const getPeriodRange = (period: Period) => {
  const today = getToday();

  let start: Date;

  if (period === "7 jours") {
    start = addDays(today, -6);
  } else if (period === "30 jours") {
    start = addDays(today, -29);
  } else {
    start = new Date(today.getFullYear(), today.getMonth() - 11, 1);
  }

  const end = new Date();
  end.setHours(23, 59, 59, 999);

  const previousEnd = new Date(start.getTime() - 1);

  const previousStart =
    period === "12 mois"
      ? new Date(start.getFullYear(), start.getMonth() - 12, 1)
      : addDays(start, period === "7 jours" ? -7 : -30);

  return {
    start,
    end,
    previousStart,
    previousEnd,
  };
};

const isBetween = (date: string, start: Date, end: Date) => {
  const value = new Date(date).getTime();

  return (
    Number.isFinite(value) &&
    value >= start.getTime() &&
    value <= end.getTime()
  );
};

const getEvolution = (current: number, previous: number) => {
  if (previous === 0) {
    return {
      value: current > 0 ? "Nouveau" : "0 %",
      positive: true,
    };
  }

  const percentage = ((current - previous) / previous) * 100;

  return {
    value: `${percentage > 0 ? "+" : ""}${percentage.toFixed(1).replace(".", ",")} %`,
    positive: percentage >= 0,
  };
};

const getChartData = (
  orders: Order[],
  period: Period,
  start: Date,
  end: Date
): SalesPoint[] => {
  const points: SalesPoint[] = [];

  if (period === "7 jours") {
    for (let i = 0; i < 7; i++) {
      const date = addDays(start, i);

      const amount = orders
        .filter((order) => {
          const orderDate = new Date(order.order_date);

          return (
            orderDate.getFullYear() === date.getFullYear() &&
            orderDate.getMonth() === date.getMonth() &&
            orderDate.getDate() === date.getDate()
          );
        })
        .reduce((total, order) => total + Number(order.product_total), 0);

      points.push({
        label: date.toLocaleDateString("fr-FR", {
          weekday: "short",
        }),
        amount,
      });
    }
  } else if (period === "30 jours") {
    for (let i = 0; i < 5; i++) {
      const bucketStart = addDays(start, i * 7);
      const bucketEnd = new Date(
        Math.min(
          addDays(bucketStart, 6).getTime(),
          end.getTime()
        )
      );

      const amount = orders
        .filter((order) =>
          isBetween(order.order_date, bucketStart, bucketEnd)
        )
        .reduce((total, order) => total + Number(order.product_total), 0);

      points.push({
        label: `Sem. ${i + 1}`,
        amount,
      });
    }
  } else {
    for (let i = 0; i < 12; i++) {
      const date = new Date(
        start.getFullYear(),
        start.getMonth() + i,
        1
      );

      const nextMonth = new Date(
        date.getFullYear(),
        date.getMonth() + 1,
        1
      );

      const amount = orders
        .filter((order) => {
          const orderDate = new Date(order.order_date);

          return (
            orderDate >= date &&
            orderDate < nextMonth
          );
        })
        .reduce((total, order) => total + Number(order.product_total), 0);

      points.push({
        label: date.toLocaleDateString("fr-FR", {
          month: "short",
        }),
        amount,
      });
    }
  }

  return points;
};

function Rapports() {
  const [period, setPeriod] = useState<Period>("7 jours");

  const [orders, setOrders] = useState<Order[]>([]);
  const [orderItems, setOrderItems] = useState<OrderItem[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [stockLots, setStockLots] = useState<StockLot[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Chargement des données
  const loadData = async () => {
    setLoading(true);
    setError("");

    try {
      const [
        ordersResult,
        itemsResult,
        productsResult,
        stockResult,
      ] = await Promise.all([
        supabase
          .from("orders")
          .select(
            "id, reference, order_date, status, payment_status, product_total"
          ),

        supabase
          .from("order_items")
          .select(
            "id, order_id, product_id, quantity, unit_price, line_total"
          ),

        supabase
          .from("products")
          .select("id, name, unit, minimum_stock, is_active"),

        supabase
          .from("stock_lots")
          .select("product_id, remaining_quantity"),
      ]);

      if (ordersResult.error) throw ordersResult.error;
      if (itemsResult.error) throw itemsResult.error;
      if (productsResult.error) throw productsResult.error;
      if (stockResult.error) throw stockResult.error;

      setOrders((ordersResult.data ?? []) as Order[]);
      setOrderItems((itemsResult.data ?? []) as OrderItem[]);
      setProducts((productsResult.data ?? []) as Product[]);
      setStockLots((stockResult.data ?? []) as StockLot[]);
    } catch (err) {
      console.error("Erreur de chargement des rapports :", err);
      setError("Impossible de charger les données des rapports.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Calcul des rapports
  const report = useMemo(() => {
    const {
      start,
      end,
      previousStart,
      previousEnd,
    } = getPeriodRange(period);

    // CA : commandes payées et non annulées.
    // Les frais de livraison sont exclus.
    const eligibleOrders = orders.filter(
      (order) =>
        order.payment_status === "paid" &&
        order.status !== "cancelled"
    );

    const currentOrders = eligibleOrders.filter((order) =>
      isBetween(order.order_date, start, end)
    );

    const previousOrders = eligibleOrders.filter((order) =>
      isBetween(order.order_date, previousStart, previousEnd)
    );

    const revenue = (list: Order[]) =>
      list.reduce(
        (total, order) => total + Number(order.product_total || 0),
        0
      );

    const currentRevenue = revenue(currentOrders);
    const previousRevenue = revenue(previousOrders);

    const currentOrderCount = currentOrders.length;
    const previousOrderCount = previousOrders.length;

    const currentAverage =
      currentOrderCount > 0
        ? currentRevenue / currentOrderCount
        : 0;

    const previousAverage =
      previousOrderCount > 0
        ? previousRevenue / previousOrderCount
        : 0;

    // Les quantités réellement sorties du stock
    const confirmedOrders = orders.filter(
      (order) => order.status === "confirmed"
    );

    const currentConfirmedOrders = confirmedOrders.filter((order) =>
      isBetween(order.order_date, start, end)
    );

    const previousConfirmedOrders = confirmedOrders.filter((order) =>
      isBetween(order.order_date, previousStart, previousEnd)
    );

    const currentOrderIds = new Set(
      currentConfirmedOrders.map((order) => order.id)
    );

    const previousOrderIds = new Set(
      previousConfirmedOrders.map((order) => order.id)
    );

    const currentItems = orderItems.filter((item) =>
      currentOrderIds.has(item.order_id)
    );

    const previousItems = orderItems.filter((item) =>
      previousOrderIds.has(item.order_id)
    );

    const currentQuantity = currentItems.reduce(
      (total, item) => total + Number(item.quantity || 0),
      0
    );

    const previousQuantity = previousItems.reduce(
      (total, item) => total + Number(item.quantity || 0),
      0
    );

    // Graphique des ventes
    const currentData = getChartData(
      currentOrders,
      period,
      start,
      end
    );

    const totalSales = currentData.reduce(
      (total, item) => total + item.amount,
      0
    );

    const maxAmount = Math.max(
      1,
      ...currentData.map((item) => item.amount)
    );

    // Classement des produits
    const productMap = new Map(
      products.map((product) => [product.id, product])
    );

    const productTotals = new Map<
      string,
      { quantity: number; revenue: number }
    >();

    currentItems.forEach((item) => {
      const current = productTotals.get(item.product_id) || {
        quantity: 0,
        revenue: 0,
      };

      productTotals.set(item.product_id, {
        quantity:
          current.quantity + Number(item.quantity || 0),
        revenue:
          current.revenue +
          Number(
            item.line_total ??
              Number(item.quantity) * Number(item.unit_price)
          ),
      });
    });

    const sortedProducts = Array.from(productTotals.entries())
      .map(([productId, values]) => ({
        name: productMap.get(productId)?.name || "Produit inconnu",
        quantity: values.quantity,
        revenue: values.revenue,
        percentage: 0,
      }))
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5);

    const maxProductQuantity = Math.max(
      1,
      ...sortedProducts.map((product) => product.quantity)
    );

    const topProducts: TopProduct[] = sortedProducts.map((product) => ({
      ...product,
      percentage: (product.quantity / maxProductQuantity) * 100,
    }));

    // Stocks actuels
    const stockMap = new Map<string, number>();

    stockLots.forEach((lot) => {
      const current = stockMap.get(lot.product_id) || 0;

      stockMap.set(
        lot.product_id,
        current + Number(lot.remaining_quantity || 0)
      );
    });

    const stockData: StockItem[] = products
      .filter((product) => product.is_active)
      .map((product) => {
        const quantity = stockMap.get(product.id) || 0;

        let status = "Normal";

        if (quantity <= 0) {
          status = "Rupture";
        } else if (quantity <= Number(product.minimum_stock)) {
          status = "Faible";
        }

        return {
          name: product.name,
          quantity,
          unit: product.unit,
          status,
        };
      })
      .sort((a, b) => a.quantity - b.quantity);

    return {
      currentRevenue,
      previousRevenue,
      currentOrderCount,
      previousOrderCount,
      currentAverage,
      previousAverage,
      currentQuantity,
      previousQuantity,
      currentData,
      totalSales,
      maxAmount,
      topProducts,
      stockData,
      revenueEvolution: getEvolution(
        currentRevenue,
        previousRevenue
      ),
      orderEvolution: getEvolution(
        currentOrderCount,
        previousOrderCount
      ),
      averageEvolution: getEvolution(
        currentAverage,
        previousAverage
      ),
      quantityEvolution: getEvolution(
        currentQuantity,
        previousQuantity
      ),
    };
  }, [orders, orderItems, products, stockLots, period]);

  // Export CSV
  const handleExport = () => {
    const rows = [
      ["Rapport Vary Hikari"],
      ["Période", period],
      [],
      ["Indicateurs", "Valeurs"],
      ["Chiffre d'affaires", String(report.currentRevenue)],
      ["Commandes payées", String(report.currentOrderCount)],
      ["Panier moyen", String(report.currentAverage)],
      ["Quantités sorties du stock", String(report.currentQuantity)],
      [],
      ["Évolution des ventes"],
      ["Période", "Montant (Ar)"],
      ...report.currentData.map((item) => [
        item.label,
        String(item.amount),
      ]),
      [],
      ["Produits les plus vendus"],
      ["Produit", "Quantité", "Chiffre d'affaires (Ar)"],
      ...report.topProducts.map((product) => [
        product.name,
        String(product.quantity),
        String(product.revenue),
      ]),
      [],
      ["État des stocks"],
      ["Produit", "Quantité disponible", "Unité", "Statut"],
      ...report.stockData.map((stock) => [
        stock.name,
        String(stock.quantity),
        stock.unit,
        stock.status,
      ]),
    ];

    const csv = rows
      .map((row) =>
        row
          .map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`)
          .join(";")
      )
      .join("\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `rapport-vary-hikari-${period.replace(" ", "-")}.csv`;
    link.click();

    URL.revokeObjectURL(url);
  };

  return (
    <div className="rapports-page">
      <div className="rapports-header">
        <div>
          <h2>Rapports</h2>
          <p>Analysez les performances et l'activité de Vary Hikari.</p>
        </div>

        <div className="rapports-header-actions">
          <div className="rapports-period-select">
            <CalendarDays size={14} />
            <select
              value={period}
              onChange={(event) =>
                setPeriod(event.target.value as Period)
              }
            >
              <option value="7 jours">7 derniers jours</option>
              <option value="30 jours">30 derniers jours</option>
              <option value="12 mois">12 derniers mois</option>
            </select>
          </div>

          <button
            className="rapports-export-button"
            onClick={handleExport}
            disabled={loading}
          >
            <Download size={14} />
            Exporter
          </button>
        </div>
      </div>

      {error && (
        <div className="rapports-error">
          {error}
          <button onClick={loadData}>Réessayer</button>
        </div>
      )}

      {/* Indicateurs principaux */}
      <div className="rapports-stats">
        <div className="rapports-stat-card">
          <div className="rapports-stat-top">
            <span>Chiffre d'affaires</span>
            <div className="rapports-stat-icon gold">
              <Wallet size={17} />
            </div>
          </div>

          <h3>
            {loading ? "..." : formatAmount(report.currentRevenue)}
          </h3>

          <div
            className={`rapports-stat-evolution ${
              report.revenueEvolution.positive ? "positive" : "negative"
            }`}
          >
            {report.revenueEvolution.positive ? (
              <ArrowUpRight size={13} />
            ) : (
              <ArrowDownRight size={13} />
            )}
            <strong>{report.revenueEvolution.value}</strong>
            <span>vs période précédente</span>
          </div>
        </div>

        <div className="rapports-stat-card">
          <div className="rapports-stat-top">
            <span>Commandes</span>
            <div className="rapports-stat-icon blue">
              <ShoppingBag size={17} />
            </div>
          </div>

          <h3>
            {loading ? "..." : report.currentOrderCount}
          </h3>

          <div
            className={`rapports-stat-evolution ${
              report.orderEvolution.positive ? "positive" : "negative"
            }`}
          >
            {report.orderEvolution.positive ? (
              <ArrowUpRight size={13} />
            ) : (
              <ArrowDownRight size={13} />
            )}
            <strong>{report.orderEvolution.value}</strong>
            <span>vs période précédente</span>
          </div>
        </div>

        <div className="rapports-stat-card">
          <div className="rapports-stat-top">
            <span>Panier moyen</span>
            <div className="rapports-stat-icon green">
              <CircleDollarSign size={17} />
            </div>
          </div>

          <h3>
            {loading ? "..." : formatAmount(report.currentAverage)}
          </h3>

          <div
            className={`rapports-stat-evolution ${
              report.averageEvolution.positive ? "positive" : "negative"
            }`}
          >
            {report.averageEvolution.positive ? (
              <ArrowUpRight size={13} />
            ) : (
              <ArrowDownRight size={13} />
            )}
            <strong>{report.averageEvolution.value}</strong>
            <span>vs période précédente</span>
          </div>
        </div>

        <div className="rapports-stat-card">
          <div className="rapports-stat-top">
            <span>Produits sortis du stock</span>
            <div className="rapports-stat-icon purple">
              <Package size={17} />
            </div>
          </div>

          <h3>
            {loading ? "..." : `${formatQuantity(report.currentQuantity)} unités`}
          </h3>

          <div
            className={`rapports-stat-evolution ${
              report.quantityEvolution.positive ? "positive" : "negative"
            }`}
          >
            {report.quantityEvolution.positive ? (
              <ArrowUpRight size={13} />
            ) : (
              <ArrowDownRight size={13} />
            )}
            <strong>{report.quantityEvolution.value}</strong>
            <span>vs période précédente</span>
          </div>
        </div>
      </div>

      {/* Graphique des ventes */}
      <section className="rapports-card rapports-sales-card">
        <div className="rapports-card-header">
          <div>
            <h3>Évolution des ventes</h3>
            <p>Chiffre d'affaires des commandes payées.</p>
          </div>

          <div className="rapports-chart-total">
            <span>Total de la période</span>
            <strong>
              {loading ? "..." : formatAmount(report.totalSales)}
            </strong>
          </div>
        </div>

        <div className="rapports-chart">
          <div className="rapports-chart-y-axis">
            <span>{formatAmount(report.maxAmount)}</span>
            <span>{formatAmount(report.maxAmount * 0.75)}</span>
            <span>{formatAmount(report.maxAmount * 0.5)}</span>
            <span>{formatAmount(report.maxAmount * 0.25)}</span>
            <span>0 Ar</span>
          </div>

          <div className="rapports-chart-content">
            <div className="rapports-chart-grid">
              {[0, 1, 2, 3, 4].map((line) => (
                <div key={line} />
              ))}
            </div>

            <div className="rapports-chart-bars">
              {report.currentData.map((item) => (
                <div className="rapports-chart-column" key={item.label}>
                  <div className="rapports-chart-bar-wrapper">
                    <div
                      className="rapports-chart-bar"
                      style={{
                        height: `${(item.amount / report.maxAmount) * 100}%`,
                      }}
                      title={formatAmount(item.amount)}
                    />
                  </div>

                  <span>{item.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {!loading && report.currentOrderCount === 0 && (
          <div className="rapports-empty">
            Aucune vente enregistrée sur cette période.
          </div>
        )}
      </section>

      {/* Produits et stocks */}
      <div className="rapports-bottom-grid">
        <section className="rapports-card">
          <div className="rapports-card-header">
            <div>
              <h3>Produits les plus vendus</h3>
              <p>Classement par quantité réellement sortie du stock.</p>
            </div>

            <BarChart3 size={17} />
          </div>

          <div className="rapports-products-list">
            {loading ? (
              <div className="rapports-empty">Chargement...</div>
            ) : report.topProducts.length > 0 ? (
              report.topProducts.map((product, index) => (
                <div className="rapports-product-item" key={product.name}>
                  <div className="rapports-product-info">
                    <div className="rapports-product-rank">
                      {index + 1}
                    </div>

                    <div className="rapports-product-details">
                      <strong>{product.name}</strong>
                      <span>
                        {formatQuantity(product.quantity)} unités vendues
                      </span>
                    </div>
                  </div>

                  <div className="rapports-product-result">
                    <strong>{formatAmount(product.revenue)}</strong>
                    <div className="rapports-progress">
                      <div
                        style={{ width: `${product.percentage}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="rapports-empty">
                Aucun produit vendu sur cette période.
              </div>
            )}
          </div>
        </section>

        <section className="rapports-card">
          <div className="rapports-card-header">
            <div>
              <h3>État des stocks</h3>
              <p>Situation actuelle des produits.</p>
            </div>

            <Package size={17} />
          </div>

          <div className="rapports-stock-list">
            {loading ? (
              <div className="rapports-empty">Chargement...</div>
            ) : report.stockData.length > 0 ? (
              report.stockData.map((stock) => (
                <div className="rapports-stock-item" key={stock.name}>
                  <div>
                    <strong>{stock.name}</strong>
                    <span>
                      {formatQuantity(stock.quantity)} {stock.unit} disponibles
                    </span>
                  </div>

                  <span
                    className={`rapports-stock-status ${
                      stock.status === "Normal" ? "normal" : "low"
                    }`}
                  >
                    {stock.status}
                  </span>
                </div>
              ))
            ) : (
              <div className="rapports-empty">
                Aucun produit actif.
              </div>
            )}
          </div>

          <div className="rapports-stock-note">
            <Package size={14} />
            <span>
              Les alertes sont calculées selon le seuil minimum défini
              pour chaque produit.
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}

export default Rapports;
