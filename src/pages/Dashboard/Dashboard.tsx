
import { useEffect, useMemo, useState } from "react";
import {
  ShoppingBag,
  Wallet,
  Package,
  Users,
  ArrowUpRight,
  ArrowDownRight,
  Clock,
  TrendingUp,
  LoaderCircle,
  RefreshCw,
} from "lucide-react";

import { supabase } from "../../lib/supabase";
import "./Dashboard.scss";

type Order = {
  id: string;
  reference: string;
  order_date: string;
  status: string;
  payment_status: string;
  product_total: number;
};

type Transaction = {
  id: string;
  category: string;
  direction: string;
  status: string;
  amount: number;
  transaction_date: string;
  description: string | null;
  party: string | null;
  cash_holder: string | null;
};

type StockLot = {
  product_id: string;
  remaining_quantity: number;
};

type Product = {
  id: string;
  name: string;
  unit: string;
  is_active: boolean;
};

type StockMovement = {
  id: string;
  movement_type: string;
  quantity: number;
  created_at: string;
  reason: string | null;
};

type Activity = {
  id: string;
  title: string;
  description: string;
  date: string;
  type: "order" | "incoming" | "outgoing" | "stock";
};

type SalesDay = {
  label: string;
  amount: number;
};

const formatAmount = (value: number) =>
  new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 0,
  }).format(value) + " Ar";

const formatQuantity = (value: number) =>
  new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 2,
  }).format(value);

const formatDate = (date: string) =>
  new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));

function Dashboard() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [stockLots, setStockLots] = useState<StockLot[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [stockMovements, setStockMovements] = useState<StockMovement[]>([]);
  const [customersCount, setCustomersCount] = useState(0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = async () => {
    setLoading(true);
    setError("");

    try {
      const [
        ordersResult,
        transactionsResult,
        stockLotsResult,
        productsResult,
        customersResult,
        movementsResult,
      ] = await Promise.all([
        supabase
          .from("orders")
          .select(
            "id, reference, order_date, status, payment_status, product_total"
          )
          .order("order_date", { ascending: false }),

        supabase
          .from("accounting_transactions")
          .select(
            "id, category, direction, status, amount, transaction_date, description, party, cash_holder"
          )
          .order("transaction_date", { ascending: false }),

        supabase
          .from("stock_lots")
          .select("product_id, remaining_quantity"),

        supabase
          .from("products")
          .select("id, name, unit, is_active"),

        supabase
          .from("customers")
          .select("id", { count: "exact", head: true }),

        supabase
          .from("stock_movements")
          .select("id, movement_type, quantity, created_at, reason")
          .order("created_at", { ascending: false })
          .limit(10),
      ]);

      const queryErrors = [
        ordersResult.error,
        transactionsResult.error,
        stockLotsResult.error,
        productsResult.error,
        customersResult.error,
        movementsResult.error,
      ].filter(Boolean);

      if (queryErrors.length > 0) {
        console.error("Erreur chargement Dashboard :", queryErrors);
        throw new Error(
          "Certaines données du tableau de bord n'ont pas pu être chargées."
        );
      }

      setOrders((ordersResult.data || []) as Order[]);
      setTransactions((transactionsResult.data || []) as Transaction[]);
      setStockLots((stockLotsResult.data || []) as StockLot[]);
      setProducts((productsResult.data || []) as Product[]);
      setCustomersCount(customersResult.count || 0);
      setStockMovements((movementsResult.data || []) as StockMovement[]);
    } catch (error) {
      console.error("Erreur chargement Dashboard :", error);
      setError(
        error instanceof Error
          ? error.message
          : "Impossible de charger les données du tableau de bord."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  // Commandes prises en compte dans le chiffre d'affaires.
  const paidOrders = useMemo(
    () =>
      orders.filter(
        (order) =>
          order.payment_status === "paid" &&
          order.status !== "cancelled"
      ),
    [orders]
  );

  // Chiffre d'affaires.
  const totalRevenue = useMemo(
    () =>
      paidOrders.reduce(
        (total, order) => total + Number(order.product_total || 0),
        0
      ),
    [paidOrders]
  );

  // Stock physique.
  const totalStock = useMemo(
    () =>
      stockLots.reduce(
        (total, lot) => total + Number(lot.remaining_quantity || 0),
        0
      ),
    [stockLots]
  );

  const activeProducts = useMemo(
    () => products.filter((product) => product.is_active),
    [products]
  );

  // Situation comptable :
  // uniquement la caisse du comptable,
  // les opérations confirmées,
  // sans transferts ni anciennes opérations "other".
 const confirmedTransactions = useMemo(
  () =>
    transactions.filter(
      (transaction) =>
        transaction.status === "confirmed" &&
        transaction.cash_holder === "accountant" &&
        transaction.category !== "other"
    ),
  [transactions]
);

  const totalIncoming = useMemo(
    () =>
      confirmedTransactions
        .filter(
          (transaction) => transaction.direction === "incoming"
        )
        .reduce(
          (total, transaction) =>
            total + Number(transaction.amount || 0),
          0
        ),
    [confirmedTransactions]
  );

  const totalOutgoing = useMemo(
    () =>
      confirmedTransactions
        .filter(
          (transaction) => transaction.direction === "outgoing"
        )
        .reduce(
          (total, transaction) =>
            total + Number(transaction.amount || 0),
          0
        ),
    [confirmedTransactions]
  );

  const balance = totalIncoming - totalOutgoing;

  // Graphique des ventes des 7 derniers jours.
  const salesData = useMemo(() => {
    const days: SalesDay[] = [];
    const today = new Date();

    for (let i = 6; i >= 0; i--) {
      const date = new Date(today);
      date.setHours(0, 0, 0, 0);
      date.setDate(date.getDate() - i);

      const nextDate = new Date(date);
      nextDate.setDate(nextDate.getDate() + 1);

      const amount = paidOrders
        .filter((order) => {
          const orderDate = new Date(order.order_date);
          return orderDate >= date && orderDate < nextDate;
        })
        .reduce(
          (total, order) =>
            total + Number(order.product_total || 0),
          0
        );

      days.push({
        label: new Intl.DateTimeFormat("fr-FR", {
          weekday: "short",
        }).format(date),
        amount,
      });
    }

    return days;
  }, [paidOrders]);

  const maxSales = Math.max(
    ...salesData.map((day) => day.amount),
    1
  );

  // Activité récente.
  const activities = useMemo(() => {
    const orderActivities: Activity[] = orders
      .slice(0, 5)
      .map((order) => ({
        id: `order-${order.id}`,
        title: `Commande ${order.reference}`,
        description:
          order.status === "cancelled"
            ? "Commande annulée"
            : `${formatAmount(Number(order.product_total || 0))} · ${
                order.status === "confirmed"
                  ? "Confirmée"
                  : "En attente"
              }`,
        date: order.order_date,
        type: "order",
      }));

    const transactionActivities: Activity[] = transactions
      .filter(
        (transaction) => transaction.status === "confirmed"
      )
      .slice(0, 5)
      .map((transaction) => ({
        id: `transaction-${transaction.id}`,
        title:
          transaction.description ||
          transaction.party ||
          (transaction.category === "supplier_payment"
            ? "Paiement fournisseur"
            : transaction.category === "customer_payment"
              ? "Paiement client"
              : "Opération comptable"),
        description: `${
          transaction.direction === "incoming" ? "Entrée" : "Sortie"
        } · ${formatAmount(Number(transaction.amount || 0))}`,
        date: transaction.transaction_date,
        type:
          transaction.direction === "incoming"
            ? "incoming"
            : "outgoing",
      }));

    const movementActivities: Activity[] = stockMovements
      .slice(0, 5)
      .map((movement) => ({
        id: `stock-${movement.id}`,
        title:
          movement.movement_type === "entry"
            ? "Entrée de stock"
            : movement.movement_type === "exit"
              ? "Sortie de stock"
              : "Mouvement de stock",
        description:
          movement.reason ||
          `${formatQuantity(Number(movement.quantity || 0))} unités`,
        date: movement.created_at,
        type: "stock",
      }));

    return [
      ...orderActivities,
      ...transactionActivities,
      ...movementActivities,
    ]
      .sort(
        (a, b) =>
          new Date(b.date).getTime() -
          new Date(a.date).getTime()
      )
      .slice(0, 7);
  }, [orders, transactions, stockMovements]);

  const cards = [
    {
      title: "Commandes",
      value: String(
        orders.filter((order) => order.status !== "cancelled").length
      ),
      description: "Commandes non annulées",
      icon: ShoppingBag,
    },
    {
      title: "Chiffre d'affaires",
      value: formatAmount(totalRevenue),
      description: "Commandes payées, hors livraison",
      icon: Wallet,
    },
    {
      title: "Stock disponible",
      value: formatQuantity(totalStock),
      description: `${activeProducts.length} produits actifs`,
      icon: Package,
    },
    {
      title: "Clients",
      value: String(customersCount),
      description: "Clients enregistrés",
      icon: Users,
    },
  ];

  if (loading) {
    return (
      <div className="dashboard dashboard-loading">
        <LoaderCircle size={22} />
        <span>Chargement du tableau de bord...</span>
      </div>
    );
  }

  return (
    <div className="dashboard">
      <div className="dashboard-welcome">
        <div>
          <h2>Vue d'ensemble</h2>
          <p>
            Retrouvez ici les informations principales de votre activité.
          </p>
        </div>

        <button
          type="button"
          className="dashboard-refresh"
          onClick={loadDashboard}
          disabled={loading}
          title="Actualiser"
        >
          <RefreshCw size={14} />
          Actualiser
        </button>
      </div>

      {error && (
        <div className="dashboard-error">
          <span>{error}</span>
          <button type="button" onClick={loadDashboard}>
            Réessayer
          </button>
        </div>
      )}

      <div className="dashboard-cards">
        {cards.map((card) => {
          const Icon = card.icon;

          return (
            <div className="dashboard-card" key={card.title}>
              <div className="dashboard-card-icon">
                <Icon size={15} />
              </div>

              <div className="dashboard-card-info">
                <h3>{card.title}</h3>
                <strong>{card.value}</strong>
              </div>
            </div>
          );
        })}
      </div>

      <div className="dashboard-bottom">
        {/* Activité récente */}
        <section className="dashboard-panel">
          <div className="dashboard-panel-heading">
            <div>
              <h3>Activité récente</h3>
              <p>Les dernières opérations effectuées</p>
            </div>

            <Clock size={15} />
          </div>

          {activities.length === 0 ? (
            <div className="dashboard-empty">
              <div className="dashboard-empty-icon">
                <ShoppingBag size={19} />
              </div>

              <strong>Aucune activité pour le moment</strong>
              <p>Les nouvelles opérations apparaîtront ici.</p>
            </div>
          ) : (
            <div className="dashboard-activities">
              {activities.map((activity) => (
                <div
                  className="dashboard-activity"
                  key={activity.id}
                >
                  <div
                    className={`dashboard-activity-icon ${activity.type}`}
                  >
                    {activity.type === "order" ? (
                      <ShoppingBag size={14} />
                    ) : activity.type === "incoming" ? (
                      <ArrowUpRight size={14} />
                    ) : activity.type === "outgoing" ? (
                      <ArrowDownRight size={14} />
                    ) : (
                      <Package size={14} />
                    )}
                  </div>

                  <div className="dashboard-activity-info">
                    <strong>{activity.title}</strong>
                    <span>{activity.description}</span>
                  </div>

                  <time>{formatDate(activity.date)}</time>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Situation financière */}
        <section className="dashboard-panel">
          <div className="dashboard-panel-heading">
            <div>
              <h3>Situation financière</h3>
              <p>
                Résumé des mouvements financiers confirmés
              </p>
            </div>

            <Wallet size={15} />
          </div>

          <div className="dashboard-finance">
            <div>
              <span>Entrées comptables</span>
              <strong>{formatAmount(totalIncoming)}</strong>
              <ArrowUpRight size={16} />
            </div>

            <div>
              <span>Sorties comptables</span>
              <strong>{formatAmount(totalOutgoing)}</strong>
              <ArrowDownRight size={16} />
            </div>

            <div>
              <span>Solde comptable</span>
              <strong
                className={balance < 0 ? "negative" : "positive"}
              >
                {formatAmount(balance)}
              </strong>
            </div>
          </div>

          <div className="dashboard-finance-note">
            Les opérations en attente ne sont pas incluses dans ce solde.
          </div>
        </section>
      </div>

      {/* Graphique */}
      <section className="dashboard-panel dashboard-chart-panel">
        <div className="dashboard-panel-heading">
          <div>
            <h3>Évolution des ventes</h3>
            <p>Chiffre d'affaires des 7 derniers jours</p>
          </div>

          <TrendingUp size={16} />
        </div>

        <div className="dashboard-chart">
          {salesData.map((day, index) => (
            <div
              className="dashboard-chart-column"
              key={`${day.label}-${index}`}
            >
              <strong>
                {day.amount > 0
                  ? formatAmount(day.amount)
                  : "—"}
              </strong>

              <div className="dashboard-chart-track">
                <div
                  className="dashboard-chart-bar"
                  style={{
                    height: `${
                      day.amount > 0
                        ? Math.max(
                            (day.amount / maxSales) * 100,
                            4
                          )
                        : 0
                    }%`,
                  }}
                />
              </div>

              <span>{day.label}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export default Dashboard;
