
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  Clock,
  Plus,
  Search,
  Eye,
  X,
  Receipt,
  ShieldCheck,
  Package,
  Truck,
  CheckCircle2,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../contexts/AuthContext";
import "./Comptabilite.scss";

type Category =
  | "Paiement client"
  | "Paiement fournisseur"
  | "Dépense"
  | "Transfert"
  | "Autre sortie";

type Direction = "Entrée" | "Sortie";
type Status = "Confirmé" | "En attente";
type CashHolder = "accountant" | "company";

interface Transaction {
  id: string;
  reference: string;
  date: string;
  category: Category;
  categoryCode: string;
  direction: Direction;
  party: string;
  amount: number;
  paymentMethod: string;
  status: Status;
  notes: string;
  orderId: string | null;
  supplierPurchaseId: string | null;
  cashHolder: CashHolder;
}

interface SupplierPurchase {
  id: string;
  reference: string;
  supplierId: string;
  supplierName: string;
  status: string;
  totalCost: number;
  transportCost: number;
  paidAmount: number;
  pendingAmount: number;
  remainingAmount: number;
  availableAmount: number;
}

interface AccountingCashPosition {
  cash_balance: number;
  supplier_reserve: number;
  vary_hikari_available: number;
  sold_goods_reserve: number;
  unpaid_transport: number;
  unsold_stock_debt: number;

  accountant_cash_balance: number;
  accountant_sold_goods_reserve: number;
  accountant_supplier_reserve: number;
  accountant_available: number;

  company_cash_balance: number;
  company_sold_goods_reserve: number;
  company_supplier_reserve: number;
  company_available: number;
}

interface OrderInfo {
  id: string;
  reference: string;
  customer_id: string | null;
}

interface CustomerInfo {
  id: string;
  name: string;
}

interface SupplierInfo {
  id: string;
  name: string;
}

const formatAmount = (amount: number) =>
  new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 2,
  }).format(amount) + " Ar";

const formatDate = (date: string) => {
  if (!date) return "—";

  const datePart = date.slice(0, 10);
  const parsedDate = new Date(datePart + "T00:00:00");

  return parsedDate.toLocaleDateString("fr-FR");
};

const today = () => {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const getCategoryLabel = (category: string): Category => {
  switch (category) {
    case "customer_payment":
      return "Paiement client";
    case "supplier_payment":
      return "Paiement fournisseur";
    case "expense":
      return "Dépense";
    case "transfer":
      return "Transfert";
    default:
      return "Autre sortie";
  }
};

const getCategoryValue = (category: Category) => {
  switch (category) {
    case "Paiement client":
      return "customer_payment";
    case "Paiement fournisseur":
      return "supplier_payment";
    case "Dépense":
      return "expense";
    case "Transfert":
      return "transfer";
    default:
      return "other";
  }
};

const getDirectionLabel = (direction: string): Direction =>
  direction === "incoming" ? "Entrée" : "Sortie";

const getStatusLabel = (status: string): Status =>
  status === "pending" ? "En attente" : "Confirmé";

function Comptabilite() {
  const { isAdmin, role } = useAuth();

  const canSeeCashAllocation = role !== "accountant";

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [supplierPurchases, setSupplierPurchases] = useState<SupplierPurchase[]>([]);
  const [cashPosition, setCashPosition] =
    useState<AccountingCashPosition | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notification, setNotification] = useState("");

  const [search, setSearch] = useState("");
  const [filterDirection, setFilterDirection] = useState("Tous");
  const [filterStatus, setFilterStatus] = useState("Tous");

  const [showForm, setShowForm] = useState(false);
  const [selectedTransaction, setSelectedTransaction] =
    useState<Transaction | null>(null);

  const [form, setForm] = useState({
    category: "Paiement fournisseur" as Category,
    direction: "Sortie" as Direction,
    party: "",
    amount: "",
    date: today(),
    paymentMethod: "Espèces",
    status: "Confirmé" as Status,
    notes: "",
    supplierPurchaseId: "",
    cashHolder: "accountant" as CashHolder,
  });

  const selectedPurchase = supplierPurchases.find(
    (purchase) => purchase.id === form.supplierPurchaseId
  );

  const selectedCashAvailable =
    form.cashHolder === "company"
      ? cashPosition?.company_available ?? 0
      : cashPosition?.accountant_available ?? 0;

  const loadData = async () => {
    setLoading(true);
    setNotification("");

    try {
      const [
        transactionsResult,
        ordersResult,
        purchasesResult,
        customersResult,
        suppliersResult,
        purchaseItemsResult,
      ] = await Promise.all([
        supabase
          .from("accounting_transactions")
          .select("*")
          .order("transaction_date", { ascending: false }),

        supabase
          .from("orders")
          .select("id, reference, customer_id"),

        supabase
          .from("supplier_purchases")
          .select("id, reference, supplier_id, status, transport_cost")
          .neq("status", "cancelled")
          .order("created_at", { ascending: false }),

        supabase
          .from("customers")
          .select("id, name"),

        supabase
          .from("suppliers")
          .select("id, name"),

        supabase
          .from("supplier_purchase_items")
          .select("purchase_id, total_cost"),
      ]);

      if (transactionsResult.error) throw transactionsResult.error;
      if (ordersResult.error) throw ordersResult.error;
      if (purchasesResult.error) throw purchasesResult.error;
      if (customersResult.error) throw customersResult.error;
      if (suppliersResult.error) throw suppliersResult.error;
      if (purchaseItemsResult.error) throw purchaseItemsResult.error;

      const transactionsData = transactionsResult.data ?? [];
      const orders = (ordersResult.data ?? []) as OrderInfo[];
      const purchases = purchasesResult.data ?? [];
      const customers = (customersResult.data ?? []) as CustomerInfo[];
      const suppliers = (suppliersResult.data ?? []) as SupplierInfo[];
      const purchaseItems = purchaseItemsResult.data ?? [];

      if (canSeeCashAllocation) {
        const { data, error } = await supabase
          .from("accounting_cash_position")
          .select("*")
          .maybeSingle();

        if (error) throw error;

        const position = data as AccountingCashPosition | null;

        setCashPosition(
          position
            ? {
                cash_balance: Number(position.cash_balance || 0),
                supplier_reserve: Number(position.supplier_reserve || 0),
                vary_hikari_available: Number(
                  position.vary_hikari_available || 0
                ),
                sold_goods_reserve: Number(position.sold_goods_reserve || 0),
                unpaid_transport: Number(position.unpaid_transport || 0),
                unsold_stock_debt: Number(position.unsold_stock_debt || 0),

                accountant_cash_balance: Number(
                  position.accountant_cash_balance || 0
                ),
                accountant_sold_goods_reserve: Number(
                  position.accountant_sold_goods_reserve || 0
                ),
                accountant_supplier_reserve: Number(
                  position.accountant_supplier_reserve || 0
                ),
                accountant_available: Number(
                  position.accountant_available || 0
                ),

                company_cash_balance: Number(
                  position.company_cash_balance || 0
                ),
                company_sold_goods_reserve: Number(
                  position.company_sold_goods_reserve || 0
                ),
                company_supplier_reserve: Number(
                  position.company_supplier_reserve || 0
                ),
                company_available: Number(position.company_available || 0),
              }
            : null
        );
      } else {
        setCashPosition(null);
      }

      const customerMap = new Map(
        customers.map((customer) => [customer.id, customer.name])
      );

      const supplierMap = new Map(
        suppliers.map((supplier) => [supplier.id, supplier.name])
      );

      const orderMap = new Map(
        orders.map((order) => [order.id, order])
      );

      const purchaseMap = new Map(
        purchases.map((purchase) => [purchase.id, purchase])
      );

      const purchaseTotalMap = new Map<string, number>();

      purchaseItems.forEach((item) => {
        const currentTotal = purchaseTotalMap.get(item.purchase_id) || 0;

        purchaseTotalMap.set(
          item.purchase_id,
          currentTotal + Number(item.total_cost || 0)
        );
      });

      const purchasePaidMap = new Map<string, number>();
      const purchasePendingMap = new Map<string, number>();

      transactionsData.forEach((transaction) => {
        if (
          transaction.category !== "supplier_payment" ||
          transaction.direction !== "outgoing" ||
          !transaction.supplier_purchase_id
        ) {
          return;
        }

        const purchaseId = transaction.supplier_purchase_id;
        const amount = Number(transaction.amount || 0);

        if (transaction.status === "confirmed") {
          const current = purchasePaidMap.get(purchaseId) || 0;
          purchasePaidMap.set(purchaseId, current + amount);
        }

        if (transaction.status === "pending") {
          const current = purchasePendingMap.get(purchaseId) || 0;
          purchasePendingMap.set(purchaseId, current + amount);
        }
      });

      const formattedPurchases: SupplierPurchase[] = purchases.map(
        (purchase) => {
          const productTotal = purchaseTotalMap.get(purchase.id) || 0;
          const transportCost = Number(purchase.transport_cost || 0);
          const totalCost = productTotal + transportCost;

          const paidAmount = purchasePaidMap.get(purchase.id) || 0;
          const pendingAmount = purchasePendingMap.get(purchase.id) || 0;

          return {
            id: purchase.id,
            reference: purchase.reference,
            supplierId: purchase.supplier_id,
            supplierName:
              supplierMap.get(purchase.supplier_id) || "Fournisseur inconnu",
            status: purchase.status,
            totalCost,
            transportCost,
            paidAmount,
            pendingAmount,
            remainingAmount: Math.max(0, totalCost - paidAmount),
            availableAmount: Math.max(
              0,
              totalCost - paidAmount - pendingAmount
            ),
          };
        }
      );

      setSupplierPurchases(formattedPurchases);

      const formattedTransactions: Transaction[] = transactionsData.map(
        (row) => {
          const order = row.order_id
            ? orderMap.get(row.order_id)
            : undefined;

          const purchase = row.supplier_purchase_id
            ? purchaseMap.get(row.supplier_purchase_id)
            : undefined;

          const customerName = order?.customer_id
            ? customerMap.get(order.customer_id)
            : undefined;

          const supplierName = purchase
            ? supplierMap.get(purchase.supplier_id)
            : undefined;

          let party = row.party || "";

          if (!party && customerName) party = customerName;
          if (!party && supplierName) party = supplierName;
          if (!party && order?.reference) {
            party = `Commande ${order.reference}`;
          }
          if (!party && purchase?.reference) {
            party = `Approvisionnement ${purchase.reference}`;
          }
          if (!party) party = row.description || "—";

          return {
            id: row.id,
            reference: `TR-${row.id.slice(0, 8).toUpperCase()}`,
            date: row.transaction_date,
            category: getCategoryLabel(row.category),
            categoryCode: row.category,
            direction: getDirectionLabel(row.direction),
            party,
            amount: Number(row.amount),
            paymentMethod: row.payment_method || "—",
            status: getStatusLabel(row.status),
            notes: row.notes || row.description || "",
            orderId: row.order_id,
            supplierPurchaseId: row.supplier_purchase_id,
            cashHolder:
              row.cash_holder === "company" ? "company" : "accountant",
          };
        }
      );

      setTransactions(formattedTransactions);
    } catch (error) {
      console.error("Erreur de chargement comptable :", error);
      setNotification("Impossible de charger les données comptables.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [role]);

  // Même calcul que la vue SQL pour la trésorerie du comptable.
  // Les anciennes opérations de catégorie "other" sont exclues.
  const balance = useMemo(() => {
    return transactions.reduce((total, transaction) => {
      if (
        transaction.status !== "Confirmé" ||
        transaction.cashHolder !== "accountant" ||
        transaction.categoryCode === "other"
      ) {
        return total;
      }

      return transaction.direction === "Entrée"
        ? total + transaction.amount
        : total - transaction.amount;
    }, 0);
  }, [transactions]);

  const monthlyIncome = useMemo(() => {
    const month = today().slice(0, 7);

    return transactions
      .filter(
        (transaction) =>
          transaction.status === "Confirmé" &&
          transaction.direction === "Entrée" &&
          transaction.date.slice(0, 7) === month
      )
      .reduce((total, transaction) => total + transaction.amount, 0);
  }, [transactions]);

  const monthlyExpenses = useMemo(() => {
    const month = today().slice(0, 7);

    return transactions
      .filter(
        (transaction) =>
          transaction.status === "Confirmé" &&
          transaction.direction === "Sortie" &&
          transaction.date.slice(0, 7) === month
      )
      .reduce((total, transaction) => total + transaction.amount, 0);
  }, [transactions]);

  const pendingAmount = useMemo(() => {
    return transactions
      .filter((transaction) => transaction.status === "En attente")
      .reduce((total, transaction) => total + transaction.amount, 0);
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    return transactions.filter((transaction) => {
      const searchValue = search.toLowerCase();

      const matchesSearch =
        transaction.reference.toLowerCase().includes(searchValue) ||
        transaction.party.toLowerCase().includes(searchValue) ||
        transaction.category.toLowerCase().includes(searchValue);

      const matchesDirection =
        filterDirection === "Tous" ||
        transaction.direction === filterDirection;

      const matchesStatus =
        filterStatus === "Tous" ||
        transaction.status === filterStatus;

      return matchesSearch && matchesDirection && matchesStatus;
    });
  }, [transactions, search, filterDirection, filterStatus]);

  const handleCategoryChange = (category: Category) => {
    if (!isAdmin) return;

    setForm((previous) => ({
      ...previous,
      category,
      direction: "Sortie",
      status: category === "Transfert" ? "En attente" : "Confirmé",
      party: "",
      supplierPurchaseId: "",
      amount: "",
      cashHolder: "accountant",
    }));
  };

  const handleDirectionChange = (direction: Direction) => {
    if (!isAdmin) return;

    setForm((previous) => ({
      ...previous,
      direction,
      status: "En attente",
    }));
  };

  const resetForm = () => {
    setForm({
      category: "Paiement fournisseur",
      direction: "Sortie",
      party: "",
      amount: "",
      date: today(),
      paymentMethod: "Espèces",
      status: "Confirmé",
      notes: "",
      supplierPurchaseId: "",
      cashHolder: "accountant",
    });
  };

  const handlePurchaseChange = (purchaseId: string) => {
    const purchase = supplierPurchases.find(
      (item) => item.id === purchaseId
    );

    setForm((previous) => ({
      ...previous,
      supplierPurchaseId: purchaseId,
      party: purchase?.supplierName || "",
      amount: "",
      cashHolder: "accountant",
    }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!isAdmin || saving) return;

    const amount = Number(form.amount);

    if (!Number.isFinite(amount) || amount <= 0) {
      setNotification("Veuillez saisir un montant valide.");
      return;
    }

    if (form.category === "Paiement fournisseur" && !form.supplierPurchaseId) {
      setNotification("Veuillez sélectionner un approvisionnement.");
      return;
    }

    if (form.category !== "Paiement fournisseur" && !form.party.trim()) {
      setNotification("Veuillez renseigner le bénéficiaire ou l'origine.");
      return;
    }

    const isTransfer = form.category === "Transfert";

    const status = isTransfer
      ? "pending"
      : form.status === "Confirmé"
        ? "confirmed"
        : "pending";

    const transactionDate = new Date(
      `${form.date}T12:00:00`
    ).toISOString();

    const purchase = supplierPurchases.find(
      (item) => item.id === form.supplierPurchaseId
    );

    if (form.category === "Paiement fournisseur") {
      if (!purchase) {
        setNotification("Approvisionnement introuvable.");
        return;
      }

      if (purchase.availableAmount <= 0) {
        setNotification(
          "Aucun montant disponible pour cet approvisionnement."
        );
        return;
      }

      if (amount > purchase.availableAmount) {
        setNotification(
          `Montant trop élevé. Disponible sur cet approvisionnement : ${formatAmount(
            purchase.availableAmount
          )}.`
        );
        return;
      }
    }

    // Protection de la trésorerie sélectionnée.
    // Les paiements fournisseur sont gérés séparément par leur approvisionnement.
    if (
      form.category !== "Paiement fournisseur" &&
      form.direction === "Sortie" &&
      status === "confirmed" &&
      cashPosition &&
      amount > selectedCashAvailable
    ) {
      setNotification(
        `Montant supérieur au disponible de cette trésorerie : ${formatAmount(
          selectedCashAvailable
        )}. La réserve fournisseur est protégée.`
      );
      return;
    }

    const party =
      form.category === "Paiement fournisseur"
        ? purchase?.supplierName || ""
        : form.party.trim();

    setSaving(true);
    setNotification("");

    try {
      if (form.category === "Paiement fournisseur") {
        const { error } = await supabase.rpc("register_supplier_payment", {
          p_purchase_id: form.supplierPurchaseId,
          p_amount: amount,
          p_transaction_date: transactionDate,
          p_payment_method: form.paymentMethod,
          p_notes: form.notes.trim() || null,
          p_status: status,
        });

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("accounting_transactions")
          .insert({
            category: getCategoryValue(form.category),
            direction: form.direction === "Entrée" ? "incoming" : "outgoing",
            status,
            amount,
            transaction_date: transactionDate,
            supplier_purchase_id: null,
            order_id: null,
            party,
            payment_method: form.paymentMethod,
            notes: form.notes.trim() || null,
            description: form.notes.trim() || null,
            cash_holder: form.cashHolder,
          });

        if (error) throw error;
      }

      resetForm();
      setShowForm(false);

      await loadData();

      setNotification("Opération enregistrée avec succès.");
    } catch (error) {
      console.error("Erreur d'enregistrement :", error);

      const message =
        error && typeof error === "object" && "message" in error
          ? String(error.message)
          : "";

      setNotification(
        message
          ? `Impossible d'enregistrer : ${message}`
          : "Impossible d'enregistrer l'opération. Vérifiez les informations."
      );
    } finally {
      setSaving(false);
    }
  };

  const confirmTransaction = async (id: string) => {
    if (!isAdmin || saving) return;

    const transaction = transactions.find((item) => item.id === id);

    if (!transaction) {
      setNotification("Transaction introuvable.");
      return;
    }

    if (transaction.status !== "En attente") {
      setNotification("Cette opération n'est plus en attente.");
      return;
    }

    // Vérification du disponible avant de confirmer une sortie.
    if (
      transaction.direction === "Sortie" &&
      transaction.category !== "Paiement fournisseur" &&
      cashPosition
    ) {
      const available =
        transaction.cashHolder === "company"
          ? cashPosition.company_available
          : cashPosition.accountant_available;

      if (transaction.amount > available) {
        setNotification(
          `Confirmation impossible. Disponible dans cette trésorerie : ${formatAmount(
            available
          )}.`
        );
        return;
      }
    }

    setSaving(true);
    setNotification("");

    try {
      if (transaction.category === "Paiement fournisseur") {
        const { error } = await supabase.rpc("confirm_supplier_payment", {
          p_transaction_id: id,
        });

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("accounting_transactions")
          .update({ status: "confirmed" })
          .eq("id", id)
          .eq("status", "pending");

        if (error) throw error;
      }

      setSelectedTransaction(null);

      await loadData();

      setNotification("Opération confirmée avec succès.");
    } catch (error) {
      console.error("Erreur de confirmation :", error);

      const message =
        error && typeof error === "object" && "message" in error
          ? String(error.message)
          : "";

      setNotification(
        message
          ? `Impossible de confirmer : ${message}`
          : "Impossible de confirmer cette opération."
      );
    } finally {
      setSaving(false);
    }
  };

  const displayedBalance =
    cashPosition?.accountant_cash_balance ?? balance;

  return (
    <div className="comptabilite-page">
      <div className="comptabilite-header">
        <div>
          <h2>Comptabilité</h2>
          <p>Suivez les mouvements d'argent du comptable et de l'entreprise.</p>
        </div>

        {isAdmin && (
          <button
            className="comptabilite-add-button"
            onClick={() => {
              setNotification("");
              setShowForm(true);
            }}
          >
            <Plus size={15} />
            Nouvelle opération
          </button>
        )}
      </div>

      {notification && (
        <div className="comptabilite-notification">
          {notification}
        </div>
      )}

      <div className="comptabilite-balance">
        <div className="comptabilite-balance-info">
          <span>Trésorerie du comptable</span>
          <h3>
            {loading ? "Chargement..." : formatAmount(displayedBalance)}
          </h3>
          <p>Solde réel des mouvements confirmés.</p>
        </div>

        <div className="comptabilite-balance-icon">
          <Wallet size={19} />
        </div>
      </div>

      {/* Répartition des deux trésoreries */}
      {canSeeCashAllocation && (
        <section className="comptabilite-allocation">
          <div className="comptabilite-allocation-header">
            <div>
              <h3>Répartition des trésoreries</h3>
            </div>
            <span>Calculée automatiquement</span>
          </div>

          <div className="comptabilite-allocation-grid">
            {/* Trésorerie du comptable */}
            <div className="comptabilite-allocation-card supplier">
              <div className="comptabilite-allocation-label">
                <span>Trésorerie du comptable</span>
                <Wallet size={16} />
              </div>

              <strong>
                {loading || !cashPosition
                  ? "..."
                  : formatAmount(cashPosition.accountant_cash_balance)}
              </strong>

              <p>Argent actuellement détenu par le comptable.</p>

              <div className="comptabilite-allocation-details">
                <div>
                  <div className="comptabilite-allocation-detail-label">
                    <Package size={14} />
                    <span>Réserve fournisseur</span>
                  </div>
                  <strong>
                    {loading || !cashPosition
                      ? "..."
                      : formatAmount(
                          cashPosition.accountant_supplier_reserve
                        )}
                  </strong>
                </div>

                <div>
                  <div className="comptabilite-allocation-detail-label">
                    <TrendingUp size={14} />
                    <span>Disponible comptable</span>
                  </div>
                  <strong>
                    {loading || !cashPosition
                      ? "..."
                      : formatAmount(cashPosition.accountant_available)}
                  </strong>
                </div>

                <div>
                  <div className="comptabilite-allocation-detail-label">
                    <Package size={14} />
                    <span>Réserve sur riz vendu</span>
                  </div>
                  <strong>
                    {loading || !cashPosition
                      ? "..."
                      : formatAmount(
                          cashPosition.accountant_sold_goods_reserve
                        )}
                  </strong>
                </div>
              </div>
            </div>

            {/* Trésorerie Vary Hikari */}
            <div className="comptabilite-allocation-card available">
              <div className="comptabilite-allocation-label">
                <span>Trésorerie Vary Hikari</span>
                <TrendingUp size={16} />
              </div>

              <strong>
                {loading || !cashPosition
                  ? "..."
                  : formatAmount(cashPosition.company_cash_balance)}
              </strong>

              <p>Argent directement détenu par l'entreprise.</p>

              <div className="comptabilite-allocation-details">
                <div>
                  <div className="comptabilite-allocation-detail-label">
                    <Package size={14} />
                    <span>Réserve fournisseur</span>
                  </div>
                  <strong>
                    {loading || !cashPosition
                      ? "..."
                      : formatAmount(cashPosition.company_supplier_reserve)}
                  </strong>
                </div>

                <div>
                  <div className="comptabilite-allocation-detail-label">
                    <TrendingUp size={14} />
                    <span>Disponible entreprise</span>
                  </div>
                  <strong>
                    {loading || !cashPosition
                      ? "..."
                      : formatAmount(cashPosition.company_available)}
                  </strong>
                </div>

                <div>
                  <div className="comptabilite-allocation-detail-label">
                    <Package size={14} />
                    <span>Réserve sur riz vendu</span>
                  </div>
                  <strong>
                    {loading || !cashPosition
                      ? "..."
                      : formatAmount(cashPosition.company_sold_goods_reserve)}
                  </strong>
                </div>
              </div>
            </div>
          </div>

          {/* Situation globale */}
          <div className="comptabilite-allocation-details">
            <div>
              <div className="comptabilite-allocation-detail-label">
                <Wallet size={14} />
                <span>Trésorerie globale</span>
              </div>
              <strong>
                {loading || !cashPosition
                  ? "..."
                  : formatAmount(cashPosition.cash_balance)}
              </strong>
            </div>

            <div>
              <div className="comptabilite-allocation-detail-label">
                <Package size={14} />
                <span>Réserve fournisseur globale</span>
              </div>
              <strong>
                {loading || !cashPosition
                  ? "..."
                  : formatAmount(cashPosition.supplier_reserve)}
              </strong>
            </div>

            <div>
              <div className="comptabilite-allocation-detail-label">
                <TrendingUp size={14} />
                <span>Disponible global</span>
              </div>
              <strong>
                {loading || !cashPosition
                  ? "..."
                  : formatAmount(cashPosition.vary_hikari_available)}
              </strong>
            </div>

            <div>
              <div className="comptabilite-allocation-detail-label">
                <Package size={14} />
                <span>Réserve sur riz vendu</span>
              </div>
              <strong>
                {loading || !cashPosition
                  ? "..."
                  : formatAmount(cashPosition.sold_goods_reserve)}
              </strong>
            </div>

            <div>
              <div className="comptabilite-allocation-detail-label">
                <Truck size={14} />
                <span>Transport fournisseur impayé</span>
              </div>
              <strong>
                {loading || !cashPosition
                  ? "..."
                  : formatAmount(cashPosition.unpaid_transport)}
              </strong>
            </div>

            <div className="stock-debt">
              <div className="comptabilite-allocation-detail-label">
                <Package size={14} />
                <span>Dette du riz encore en stock</span>
              </div>
              <strong>
                {loading || !cashPosition
                  ? "..."
                  : formatAmount(cashPosition.unsold_stock_debt)}
              </strong>
              <p>
                Dette suivie séparément, non incluse dans la réserve actuelle.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Statistiques */}
      <div className="comptabilite-stats">
        <div className="comptabilite-stat-card">
          <div className="comptabilite-stat-icon income">
            <TrendingUp size={17} />
          </div>
          <div>
            <span>Entrées du mois</span>
            <h3>{loading ? "..." : formatAmount(monthlyIncome)}</h3>
          </div>
        </div>

        <div className="comptabilite-stat-card">
          <div className="comptabilite-stat-icon expense">
            <TrendingDown size={17} />
          </div>
          <div>
            <span>Sorties du mois</span>
            <h3>{loading ? "..." : formatAmount(monthlyExpenses)}</h3>
          </div>
        </div>

        <div className="comptabilite-stat-card">
          <div className="comptabilite-stat-icon pending">
            <Clock size={17} />
          </div>
          <div>
            <span>En attente</span>
            <h3>{loading ? "..." : formatAmount(pendingAmount)}</h3>
          </div>
        </div>
      </div>

      {/* Opérations en attente */}
      {transactions.some(
        (transaction) => transaction.status === "En attente"
      ) && (
        <section className="comptabilite-pending-section">
          <div className="comptabilite-section-title">
            <div>
              <Clock size={16} />
              <h3>Opérations en attente</h3>
            </div>
          </div>

          <div className="comptabilite-pending-list">
            {transactions
              .filter((transaction) => transaction.status === "En attente")
              .map((transaction) => (
                <div
                  className="comptabilite-pending-item"
                  key={transaction.id}
                >
                  <div className="comptabilite-pending-info">
                    <strong>{transaction.party}</strong>
                    <span>
                      {transaction.category} · {transaction.direction}
                    </span>
                  </div>

                  <strong>{formatAmount(transaction.amount)}</strong>

                  <button
                    onClick={() => setSelectedTransaction(transaction)}
                  >
                    Vérifier
                  </button>
                </div>
              ))}
          </div>
        </section>
      )}

      {/* Historique */}
      <section className="comptabilite-history">
        <div className="comptabilite-history-header">
          <div>
            <h3>Historique des opérations</h3>
            <p>Consultez les entrées et sorties d'argent.</p>
          </div>

          <div className="comptabilite-filters">
            <div className="comptabilite-search">
              <Search size={14} />
              <input
                type="text"
                placeholder="Rechercher..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>

            <select
              value={filterDirection}
              onChange={(event) => setFilterDirection(event.target.value)}
            >
              <option value="Tous">Toutes les opérations</option>
              <option value="Entrée">Entrées</option>
              <option value="Sortie">Sorties</option>
            </select>

            <select
              value={filterStatus}
              onChange={(event) => setFilterStatus(event.target.value)}
            >
              <option value="Tous">Tous les statuts</option>
              <option value="Confirmé">Confirmé</option>
              <option value="En attente">En attente</option>
            </select>
          </div>
        </div>

        <div className="comptabilite-table-container">
          <table className="comptabilite-table">
            <thead>
              <tr>
                <th>Référence</th>
                <th>Date</th>
                <th>Catégorie</th>
                <th>Bénéficiaire / Origine</th>
                <th>Montant</th>
                <th>Sens</th>
                <th>Statut</th>
                <th></th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8}>
                    <div className="comptabilite-empty">
                      Chargement des opérations...
                    </div>
                  </td>
                </tr>
              ) : filteredTransactions.length > 0 ? (
                filteredTransactions.map((transaction) => (
                  <tr key={transaction.id}>
                    <td className="comptabilite-reference">
                      {transaction.reference}
                    </td>
                    <td>{formatDate(transaction.date)}</td>
                    <td>{transaction.category}</td>
                    <td>{transaction.party}</td>
                    <td className="comptabilite-amount">
                      {formatAmount(transaction.amount)}
                    </td>
                    <td>
                      <span
                        className={`comptabilite-direction ${
                          transaction.direction === "Entrée"
                            ? "income"
                            : "expense"
                        }`}
                      >
                        {transaction.direction}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`comptabilite-status ${
                          transaction.status === "Confirmé"
                            ? "confirmed"
                            : "waiting"
                        }`}
                      >
                        {transaction.status}
                      </span>
                    </td>
                    <td>
                      <button
                        className="comptabilite-view-button"
                        onClick={() => setSelectedTransaction(transaction)}
                        title="Voir les détails"
                      >
                        <Eye size={15} />
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8}>
                    <div className="comptabilite-empty">
                      <Receipt size={25} />
                      <strong>Aucune opération trouvée</strong>
                      <span>
                        Les mouvements d'argent apparaîtront ici.
                      </span>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Formulaire d'ajout */}
      {showForm && isAdmin && (
        <div
          className="comptabilite-overlay"
          onClick={() => !saving && setShowForm(false)}
        >
          <div
            className="comptabilite-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="comptabilite-modal-header">
              <div>
                <h3>Nouvelle opération</h3>
                <p>Enregistrez un mouvement d'argent.</p>
              </div>

              <button
                type="button"
                onClick={() => !saving && setShowForm(false)}
                disabled={saving}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="comptabilite-form-body">
                <div className="comptabilite-field">
                  <label>Catégorie</label>
                  <select
                    value={form.category}
                    onChange={(event) =>
                      handleCategoryChange(event.target.value as Category)
                    }
                    disabled={saving}
                  >
                    <option value="Paiement fournisseur">
                      Paiement fournisseur
                    </option>
                    <option value="Dépense">Dépense</option>
                    <option value="Transfert">Transfert</option>
                    <option value="Autre sortie">Autre sortie</option>
                  </select>
                </div>

                {form.category !== "Paiement fournisseur" && (
                  <div className="comptabilite-field">
                    <label>Trésorerie concernée</label>
                    <select
                      value={form.cashHolder}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          cashHolder: event.target.value as CashHolder,
                        })
                      }
                      disabled={saving}
                    >
                      <option value="accountant">
                        Trésorerie du comptable
                      </option>
                      <option value="company">
                        Trésorerie Vary Hikari
                      </option>
                    </select>
                  </div>
                )}

                {form.category === "Transfert" && (
                  <div className="comptabilite-field">
                    <label>Sens du transfert</label>
                    <select
                      value={form.direction}
                      onChange={(event) =>
                        handleDirectionChange(event.target.value as Direction)
                      }
                      disabled={saving}
                    >
                      <option value="Sortie">
                        Vers l'entreprise (sortie)
                      </option>
                      <option value="Entrée">
                        Reçu de l'entreprise (entrée)
                      </option>
                    </select>
                  </div>
                )}

                {form.category === "Paiement fournisseur" && (
                  <>
                    <div className="comptabilite-field">
                      <label>Approvisionnement concerné</label>
                      <select
                        value={form.supplierPurchaseId}
                        onChange={(event) =>
                          handlePurchaseChange(event.target.value)
                        }
                        required
                        disabled={saving}
                      >
                        <option value="">
                          Sélectionner un approvisionnement
                        </option>

                        {supplierPurchases.map((purchase) => (
                          <option key={purchase.id} value={purchase.id}>
                            {purchase.reference} — {purchase.supplierName}
                          </option>
                        ))}
                      </select>
                    </div>

                    {selectedPurchase && (
                      <div className="comptabilite-purchase-summary">
                        <div>
                          <span>Montant total commandé</span>
                          <strong>
                            {formatAmount(selectedPurchase.totalCost)}
                          </strong>
                        </div>

                        <div>
                          <span>Frais de transport</span>
                          <strong>
                            {formatAmount(selectedPurchase.transportCost)}
                          </strong>
                        </div>

                        <div>
                          <span>Déjà payé</span>
                          <strong className="success">
                            {formatAmount(selectedPurchase.paidAmount)}
                          </strong>
                        </div>

                        <div>
                          <span>Paiements en attente</span>
                          <strong className="warning">
                            {formatAmount(selectedPurchase.pendingAmount)}
                          </strong>
                        </div>

                        <div>
                          <span>Reste à payer</span>
                          <strong>
                            {formatAmount(selectedPurchase.remainingAmount)}
                          </strong>
                        </div>

                        <div className="available">
                          <span>Disponible pour cet approvisionnement</span>
                          <strong>
                            {formatAmount(selectedPurchase.availableAmount)}
                          </strong>
                        </div>

                        {selectedPurchase.availableAmount <= 0 && (
                          <p className="comptabilite-purchase-warning">
                            Aucun montant disponible pour ce nouvel
                            enregistrement.
                          </p>
                        )}
                      </div>
                    )}
                  </>
                )}

                {form.category !== "Paiement fournisseur" && (
                  <div className="comptabilite-field">
                    <label>
                      {form.direction === "Entrée"
                        ? "Origine du transfert"
                        : form.category === "Dépense"
                          ? "Bénéficiaire / Motif"
                          : "Destinataire / Motif"}
                    </label>

                    <input
                      type="text"
                      placeholder="Nom ou description..."
                      value={form.party}
                      onChange={(event) =>
                        setForm({ ...form, party: event.target.value })
                      }
                      required
                      disabled={saving}
                    />
                  </div>
                )}

                <div className="comptabilite-form-row">
                  <div className="comptabilite-field">
                    <label>Montant (Ar)</label>
                    <input
                      type="number"
                      min="1"
                      step="any"
                      max={
                        form.category === "Paiement fournisseur"
                          ? selectedPurchase?.availableAmount
                          : undefined
                      }
                      placeholder="Ex : 150000"
                      value={form.amount}
                      onChange={(event) =>
                        setForm({ ...form, amount: event.target.value })
                      }
                      required
                      disabled={
                        saving ||
                        (form.category === "Paiement fournisseur" &&
                          (!selectedPurchase ||
                            selectedPurchase.availableAmount <= 0))
                      }
                    />
                  </div>

                  <div className="comptabilite-field">
                    <label>Date</label>
                    <input
                      type="date"
                      value={form.date}
                      onChange={(event) =>
                        setForm({ ...form, date: event.target.value })
                      }
                      required
                      disabled={saving}
                    />
                  </div>
                </div>

                <div className="comptabilite-field">
                  <label>Mode de paiement</label>
                  <select
                    value={form.paymentMethod}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        paymentMethod: event.target.value,
                      })
                    }
                    disabled={saving}
                  >
                    <option value="Espèces">Espèces</option>
                    <option value="Mobile Money">Mobile Money</option>
                    <option value="Virement bancaire">
                      Virement bancaire
                    </option>
                    <option value="Chèque">Chèque</option>
                  </select>
                </div>

                {form.category === "Paiement fournisseur" && (
                  <div className="comptabilite-field">
                    <label>Statut du paiement</label>
                    <select
                      value={form.status}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          status: event.target.value as Status,
                        })
                      }
                      disabled={saving}
                    >
                      <option value="Confirmé">Confirmé</option>
                      <option value="En attente">En attente</option>
                    </select>

                    <span className="comptabilite-field-hint">
                      Un paiement en attente réserve le montant, mais ne
                      diminue pas le solde comptable.
                    </span>
                  </div>
                )}

                {form.category === "Transfert" && (
                  <div className="comptabilite-confirm-info">
                    <Clock size={15} />
                    <span>
                      Ce transfert sera enregistré en attente. Il ne modifiera
                      le solde qu'après vérification et confirmation.
                    </span>
                  </div>
                )}

                {cashPosition &&
                  form.direction === "Sortie" &&
                  form.category !== "Paiement fournisseur" && (
                    <div className="comptabilite-confirm-info">
                      <ShieldCheck size={15} />
                      <span>
                        Disponible dans cette trésorerie :{" "}
                        <strong>
                          {formatAmount(selectedCashAvailable)}
                        </strong>
                        . La réserve fournisseur est protégée.
                      </span>
                    </div>
                  )}

                <div className="comptabilite-field">
                  <label>Notes (facultatif)</label>
                  <textarea
                    rows={3}
                    placeholder="Ajouter une précision..."
                    value={form.notes}
                    onChange={(event) =>
                      setForm({ ...form, notes: event.target.value })
                    }
                    disabled={saving}
                  />
                </div>
              </div>

              <div className="comptabilite-modal-footer">
                <button
                  type="button"
                  className="comptabilite-cancel-button"
                  onClick={() => setShowForm(false)}
                  disabled={saving}
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  className="comptabilite-submit-button"
                  disabled={
                    saving ||
                    (form.category === "Paiement fournisseur" &&
                      (!selectedPurchase ||
                        selectedPurchase.availableAmount <= 0))
                  }
                >
                  {saving ? "Enregistrement..." : "Enregistrer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Détails d'une opération */}
      {selectedTransaction && (
        <div
          className="comptabilite-overlay"
          onClick={() => !saving && setSelectedTransaction(null)}
        >
          <div
            className="comptabilite-modal comptabilite-detail-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="comptabilite-modal-header">
              <div>
                <h3>Détails de l'opération</h3>
                <p>{selectedTransaction.reference}</p>
              </div>

              <button
                onClick={() => setSelectedTransaction(null)}
                disabled={saving}
              >
                <X size={18} />
              </button>
            </div>

            <div className="comptabilite-detail-body">
              <div className="comptabilite-detail-amount">
                <span>Montant de l'opération</span>
                <h2>{formatAmount(selectedTransaction.amount)}</h2>
                <span
                  className={`comptabilite-status ${
                    selectedTransaction.status === "Confirmé"
                      ? "confirmed"
                      : "waiting"
                  }`}
                >
                  {selectedTransaction.status}
                </span>
              </div>

              <div className="comptabilite-detail-list">
                <div>
                  <span>Catégorie</span>
                  <strong>{selectedTransaction.category}</strong>
                </div>

                <div>
                  <span>Sens</span>
                  <strong>{selectedTransaction.direction}</strong>
                </div>

                <div>
                  <span>Trésorerie concernée</span>
                  <strong>
                    {selectedTransaction.cashHolder === "company"
                      ? "Vary Hikari"
                      : "Comptable"}
                  </strong>
                </div>

                <div>
                  <span>
                    {selectedTransaction.direction === "Entrée"
                      ? "Origine"
                      : "Bénéficiaire"}
                  </span>
                  <strong>{selectedTransaction.party}</strong>
                </div>

                <div>
                  <span>Date</span>
                  <strong>{formatDate(selectedTransaction.date)}</strong>
                </div>

                <div>
                  <span>Mode de paiement</span>
                  <strong>{selectedTransaction.paymentMethod}</strong>
                </div>

                {selectedTransaction.supplierPurchaseId && (
                  <div>
                    <span>Approvisionnement</span>
                    <strong>
                      {supplierPurchases.find(
                        (purchase) =>
                          purchase.id ===
                          selectedTransaction.supplierPurchaseId
                      )?.reference || "Approvisionnement associé"}
                    </strong>
                  </div>
                )}

                {selectedTransaction.orderId && (
                  <div>
                    <span>Commande associée</span>
                    <strong>Commande liée</strong>
                  </div>
                )}

                {selectedTransaction.notes && (
                  <div>
                    <span>Notes</span>
                    <strong>{selectedTransaction.notes}</strong>
                  </div>
                )}
              </div>

              {selectedTransaction.status === "En attente" && (
                <div className="comptabilite-confirm-info">
                  <Clock size={15} />
                  <span>
                    {isAdmin
                      ? "Vérifiez que l'argent a réellement été reçu ou envoyé avant de confirmer cette opération."
                      : "Cette opération est en attente de vérification. Seul l'administrateur peut la confirmer."}
                  </span>
                </div>
              )}
            </div>

            <div className="comptabilite-modal-footer">
              <button
                className="comptabilite-cancel-button"
                onClick={() => setSelectedTransaction(null)}
                disabled={saving}
              >
                Fermer
              </button>

              {isAdmin && selectedTransaction.status === "En attente" && (
                <button
                  className="comptabilite-submit-button"
                  onClick={() => confirmTransaction(selectedTransaction.id)}
                  disabled={saving}
                >
                  <CheckCircle2 size={15} />
                  {saving ? "Confirmation..." : "Confirmer l'opération"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Comptabilite;
