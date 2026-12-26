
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
  Trash2,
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
type TransactionCashHolder = CashHolder | "mixed";
type AllocationType = "goods" | "transport";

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
  cashHolder: TransactionCashHolder;
  supplierOperationId: string | null;
  transferId: string | null;
}

interface SupplierPurchase {
  id: string;
  reference: string;
  supplierId: string;
  supplierName: string;
  status: string;
  goodsTotal: number;
  transportCost: number;
  totalCost: number;
  paidAmount: number;
  pendingAmount: number;
  remainingAmount: number;
  availableAmount: number;
  goodsPaid: number;
  transportPaid: number;
  goodsPending: number;
  transportPending: number;
}

interface PurchaseItem {
  id: string;
  purchase_id: string;
  product_id: string | null;
  total_cost: number;
  productName: string;
}

interface SupplierPayment {
  id: string;
  supplier_id: string;
  total_amount: number;
  payment_date: string;
  status: string;
  payment_method: string;
  notes: string | null;
}

interface SupplierPaymentFund {
  id: string;
  payment_id: string;
  cash_holder: CashHolder;
  amount: number;
  transaction_id: string | null;
}

interface SupplierPaymentAllocation {
  id: string;
  payment_id: string;
  purchase_id: string;
  allocation_type: AllocationType;
  purchase_item_id: string | null;
  stock_lot_id: string | null;
  amount: number;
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

interface ActualCashPosition {
  accountant_cash_balance: number;
  company_cash_balance: number;
  total_cash_balance: number;
}
interface OrderInfo {
  id: string;
  reference: string;
  customer_id: string | null;
  order_date: string;
  status: string;
  payment_receiver: string;
  product_total: number;
}

interface CustomerInfo {
  id: string;
  name: string;
}

interface SupplierInfo {
  id: string;
  name: string;
}

interface AllocationDraft {
  purchaseId: string;
  allocationType: AllocationType;
  purchaseItemId: string;
  amount: string;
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
    case "other_expense":
    case "other":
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
      // Nouveau code distinct de l'ancien ajustement historique "other".
      return "other_expense";
  }
};

const getDirectionLabel = (direction: string): Direction =>
  direction === "incoming" ? "Entrée" : "Sortie";

const getStatusLabel = (status: string): Status =>
  status === "pending" ? "En attente" : "Confirmé";

const getErrorMessage = (error: unknown) => {
  if (
    error &&
    typeof error === "object" &&
    "message" in error
  ) {
    return String(error.message);
  }

  return "";
};

function Comptabilite() {
  const { isAdmin, role } = useAuth();

  const canSeeCashAllocation = role !== "accountant";

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [rawTransactions, setRawTransactions] = useState<any[]>([]);
  const [supplierPurchases, setSupplierPurchases] = useState<SupplierPurchase[]>([]);
  const [purchaseItems, setPurchaseItems] = useState<PurchaseItem[]>([]);
  const [supplierPayments, setSupplierPayments] = useState<SupplierPayment[]>([]);
  const [paymentFunds, setPaymentFunds] = useState<SupplierPaymentFund[]>([]);
  const [paymentAllocations, setPaymentAllocations] = useState<SupplierPaymentAllocation[]>([]);

  const [cashPosition, setCashPosition] =
    useState<AccountingCashPosition | null>(null);
  const [actualCash, setActualCash] =
    useState<ActualCashPosition | null>(null);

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
    notes: "",
    cashHolder: "accountant" as CashHolder,
    accountantFund: "",
    companyFund: "",
  });

  const [allocationDrafts, setAllocationDrafts] = useState<AllocationDraft[]>([
    {
      purchaseId: "",
      allocationType: "goods",
      purchaseItemId: "",
      amount: "",
    },
  ]);

  const totalAllocationAmount = allocationDrafts.reduce(
    (total, allocation) => total + Number(allocation.amount || 0),
    0
  );

  const accountantFundAmount = Number(form.accountantFund || 0);
  const companyFundAmount = Number(form.companyFund || 0);

  const totalFundAmount =
    accountantFundAmount + companyFundAmount;

  const selectedCashBalance =
    form.cashHolder === "company"
      ? actualCash?.company_cash_balance ?? 0
      : actualCash?.accountant_cash_balance ?? 0;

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
        productsResult,
        purchaseItemsResult,
        paymentsResult,
        fundsResult,
        allocationsResult,
        actualCashResult,
        cashPositionResult,
      ] = await Promise.all([
        supabase
          .from("accounting_transactions")
          .select("*")
          .order("transaction_date", { ascending: false }),

      supabase
        .from("orders")
        .select(`
          id,
          reference,
          customer_id,
          order_date,
          status,
          payment_receiver,
          product_total
        `),

        supabase
          .from("supplier_purchases")
          .select("id, reference, supplier_id, status, transport_cost")
          .neq("status", "cancelled")
          .order("created_at", { ascending: false }),

        supabase.from("customers").select("id, name"),

        supabase.from("suppliers").select("id, name"),

        supabase.from("products").select("id, name"),

        supabase
          .from("supplier_purchase_items")
          .select("id, purchase_id, product_id, total_cost"),

        supabase
          .from("supplier_payments")
          .select("*")
          .neq("status", "cancelled")
          .order("payment_date", { ascending: false }),

        supabase
          .from("supplier_payment_funds")
          .select("*"),

        supabase
          .from("supplier_payment_allocations")
          .select("*"),

        supabase
          .from("accounting_actual_cash_position")
          .select("*")
          .maybeSingle(),

        supabase
          .from("accounting_cash_position")
          .select("*")
          .maybeSingle(),
      ]);

      if (transactionsResult.error) throw transactionsResult.error;
      if (ordersResult.error) throw ordersResult.error;
      if (purchasesResult.error) throw purchasesResult.error;
      if (customersResult.error) throw customersResult.error;
      if (suppliersResult.error) throw suppliersResult.error;
      if (productsResult.error) throw productsResult.error;
      if (purchaseItemsResult.error) throw purchaseItemsResult.error;
      if (paymentsResult.error) throw paymentsResult.error;
      if (fundsResult.error) throw fundsResult.error;
      if (allocationsResult.error) throw allocationsResult.error;

      const transactionsData = transactionsResult.data ?? [];
      const orders = (ordersResult.data ?? []) as OrderInfo[];
      const purchases = purchasesResult.data ?? [];
      const customers = (customersResult.data ?? []) as CustomerInfo[];
      const suppliers = (suppliersResult.data ?? []) as SupplierInfo[];
      const products = productsResult.data ?? [];

      const productNameMap = new Map(
        products.map((product: any) => [product.id, product.name])
      );

      const itemsData = purchaseItemsResult.data ?? [];
      const payments = (paymentsResult.data ?? []) as SupplierPayment[];
      const funds = (fundsResult.data ?? []) as SupplierPaymentFund[];
      const allocations = (allocationsResult.data ?? []) as SupplierPaymentAllocation[];

      const actualPosition = actualCashResult.data as ActualCashPosition | null;
      const position = cashPositionResult.data as AccountingCashPosition | null;

      setActualCash(
        actualPosition
          ? {
              accountant_cash_balance: Number(
                actualPosition.accountant_cash_balance || 0
              ),
              company_cash_balance: Number(
                actualPosition.company_cash_balance || 0
              ),
              total_cash_balance: Number(
                actualPosition.total_cash_balance || 0
              ),
            }
          : null
      );

      if (canSeeCashAllocation && position) {
        setCashPosition({
          cash_balance: Number(position.cash_balance || 0),
          supplier_reserve: Number(position.supplier_reserve || 0),
          vary_hikari_available: Number(position.vary_hikari_available || 0),
          sold_goods_reserve: Number(position.sold_goods_reserve || 0),
          unpaid_transport: Number(position.unpaid_transport || 0),
          unsold_stock_debt: Number(position.unsold_stock_debt || 0),
          accountant_cash_balance: Number(position.accountant_cash_balance || 0),
          accountant_sold_goods_reserve: Number(
            position.accountant_sold_goods_reserve || 0
          ),
          accountant_supplier_reserve: Number(
            position.accountant_supplier_reserve || 0
          ),
          accountant_available: Number(position.accountant_available || 0),
          company_cash_balance: Number(position.company_cash_balance || 0),
          company_sold_goods_reserve: Number(
            position.company_sold_goods_reserve || 0
          ),
          company_supplier_reserve: Number(
            position.company_supplier_reserve || 0
          ),
          company_available: Number(position.company_available || 0),
        });
      } else {
        setCashPosition(null);
      }

      const customerMap = new Map<string, string>(
        customers.map((customer): [string, string] => [
          customer.id,
          customer.name,
        ])
      );

      const supplierMap = new Map<string, string>(
        suppliers.map((supplier): [string, string] => [
          supplier.id,
          supplier.name,
        ])
      );

      const orderMap = new Map<string, OrderInfo>(
        orders.map((order): [string, OrderInfo] => [order.id, order])
      );

      const purchaseMap = new Map<string, (typeof purchases)[number]>(
        purchases.map((purchase): [string, (typeof purchases)[number]] => [
          purchase.id,
          purchase,
        ])
      );

      const purchaseTotalMap = new Map<string, number>();

      itemsData.forEach((item) => {
        const current = purchaseTotalMap.get(item.purchase_id) || 0;

        purchaseTotalMap.set(
          item.purchase_id,
          current + Number(item.total_cost || 0)
        );
      });

      const formattedItems: PurchaseItem[] = itemsData.map((item) => ({
        id: item.id,
        purchase_id: item.purchase_id,
        product_id: item.product_id,
        total_cost: Number(item.total_cost || 0),
        productName:
          (item.product_id && productNameMap.get(item.product_id)) ||
          "Article",
      }));

      setPurchaseItems(formattedItems);

      const purchasePaidMap = new Map<string, number>();
      const purchasePendingMap = new Map<string, number>();
      const purchaseGoodsPaidMap = new Map<string, number>();
      const purchaseTransportPaidMap = new Map<string, number>();
      const purchaseGoodsPendingMap = new Map<string, number>();
      const purchaseTransportPendingMap = new Map<string, number>();

      // Anciennes opérations : conserver tout l'historique existant.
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
          purchasePaidMap.set(
            purchaseId,
            (purchasePaidMap.get(purchaseId) || 0) + amount
          );

          purchaseGoodsPaidMap.set(
            purchaseId,
            (purchaseGoodsPaidMap.get(purchaseId) || 0) + amount
          );
        }

        if (transaction.status === "pending") {
          purchasePendingMap.set(
            purchaseId,
            (purchasePendingMap.get(purchaseId) || 0) + amount
          );

          purchaseGoodsPendingMap.set(
            purchaseId,
            (purchaseGoodsPendingMap.get(purchaseId) || 0) + amount
          );
        }
      });

      // Nouvelles opérations : les allocations déterminent
      // exactement quelle dette est réglée.
      allocations.forEach((allocation) => {
        const payment = payments.find(
          (item) => item.id === allocation.payment_id
        );

        if (!payment) return;

        const purchaseId = allocation.purchase_id;
        const amount = Number(allocation.amount || 0);

        if (payment.status === "confirmed") {
          purchasePaidMap.set(
            purchaseId,
            (purchasePaidMap.get(purchaseId) || 0) + amount
          );

          if (allocation.allocation_type === "goods") {
            purchaseGoodsPaidMap.set(
              purchaseId,
              (purchaseGoodsPaidMap.get(purchaseId) || 0) + amount
            );
          } else {
            purchaseTransportPaidMap.set(
              purchaseId,
              (purchaseTransportPaidMap.get(purchaseId) || 0) + amount
            );
          }
        }

        if (payment.status === "pending") {
          purchasePendingMap.set(
            purchaseId,
            (purchasePendingMap.get(purchaseId) || 0) + amount
          );

          if (allocation.allocation_type === "goods") {
            purchaseGoodsPendingMap.set(
              purchaseId,
              (purchaseGoodsPendingMap.get(purchaseId) || 0) + amount
            );
          } else {
            purchaseTransportPendingMap.set(
              purchaseId,
              (purchaseTransportPendingMap.get(purchaseId) || 0) + amount
            );
          }
        }
      });

      const formattedPurchases: SupplierPurchase[] = purchases.map(
        (purchase) => {
          const goodsTotal = purchaseTotalMap.get(purchase.id) || 0;
          const transportCost = Number(purchase.transport_cost || 0);
          const totalCost = goodsTotal + transportCost;

          const paidAmount = purchasePaidMap.get(purchase.id) || 0;
          const pendingAmount = purchasePendingMap.get(purchase.id) || 0;

          return {
            id: purchase.id,
            reference: purchase.reference,
            supplierId: purchase.supplier_id,
            supplierName:
              supplierMap.get(purchase.supplier_id) || "Fournisseur inconnu",
            status: purchase.status,
            goodsTotal,
            transportCost,
            totalCost,
            paidAmount,
            pendingAmount,
            remainingAmount: Math.max(0, totalCost - paidAmount),
            availableAmount: Math.max(
              0,
              totalCost - paidAmount - pendingAmount
            ),
            goodsPaid: purchaseGoodsPaidMap.get(purchase.id) || 0,
            transportPaid: purchaseTransportPaidMap.get(purchase.id) || 0,
            goodsPending: purchaseGoodsPendingMap.get(purchase.id) || 0,
            transportPending:
              purchaseTransportPendingMap.get(purchase.id) || 0,
          };
        }
      );

      setSupplierPurchases(formattedPurchases);
      setSupplierPayments(payments);
      setPaymentFunds(funds);
      setPaymentAllocations(allocations);
      setRawTransactions(transactionsData);

      // Un transfert est composé de deux mouvements liés.
      // On affiche uniquement sa sortie pour éviter les doublons.
      // const formattedTransactions: Transaction[] = transactionsData
      //   .filter((row) => !row.supplier_payment_id)
      //   .filter(
      //     (row) =>
      //       row.category !== "transfer" || row.direction === "outgoing"
      //   )
      //   .map((row) => {
      const formattedTransactions: Transaction[] = transactionsData
        .filter((row) => !row.supplier_payment_id)
        .map((row) => {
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
            amount: Number(row.amount || 0),
            paymentMethod: row.payment_method || "—",
            status: getStatusLabel(row.status),
            notes: row.notes || row.description || "",
            orderId: row.order_id,
            supplierPurchaseId: row.supplier_purchase_id,
            cashHolder:
              row.cash_holder === "company" ? "company" : "accountant",
            supplierOperationId: null,
            transferId: row.transfer_id || null,
          };
        });

      // Ajouter les commandes confirmées payées à Vary Hikari
// qui ne possèdent pas déjà une transaction comptable.
const existingOrderIds = new Set(
  transactionsData
    .map((transaction) => transaction.order_id)
    .filter(Boolean)
);

orders.forEach((order) => {
  if (
    order.status !== "confirmed" ||
    order.payment_receiver !== "company" ||
    existingOrderIds.has(order.id)
  ) {
    return;
  }

  formattedTransactions.push({
    id: `order-${order.id}`,
    reference: order.reference,
    date: order.order_date,
    category: "Paiement client",
    categoryCode: "customer_payment",
    direction: "Entrée",
    party: customerMap.get(order.customer_id || "") || "Client",
    amount: Number(order.product_total || 0),
    paymentMethod: "—",
    status: "Confirmé",
    notes: `Commande ${order.reference}`,
    orderId: order.id,
    supplierPurchaseId: null,
    cashHolder: "company",
    supplierOperationId: null,
    transferId: null,
  });
});
      payments.forEach((payment) => {
        const supplierName =
          supplierMap.get(payment.supplier_id) || "Fournisseur inconnu";

        const operationFunds = funds.filter(
          (fund) => fund.payment_id === payment.id
        );

        const holders = new Set(
          operationFunds.map((fund) => fund.cash_holder)
        );

        const cashHolder: TransactionCashHolder =
          holders.size > 1
            ? "mixed"
            : holders.has("company")
              ? "company"
              : "accountant";

        formattedTransactions.push({
          id: `operation-${payment.id}`,
          reference: `PF-${payment.id.slice(0, 8).toUpperCase()}`,
          date: payment.payment_date,
          category: "Paiement fournisseur",
          categoryCode: "supplier_payment",
          direction: "Sortie",
          party: supplierName,
          amount: Number(payment.total_amount || 0),
          paymentMethod: payment.payment_method || "—",
          status: getStatusLabel(payment.status),
          notes: payment.notes || "",
          orderId: null,
          supplierPurchaseId: null,
          cashHolder,
          supplierOperationId: payment.id,
          transferId: null,
        });
      });

      // formattedTransactions.sort(
      //   (a, b) =>
      //     new Date(b.date).getTime() - new Date(a.date).getTime()
      // );
     formattedTransactions.sort(
  (a, b) =>
    new Date(b.date).getTime() - new Date(a.date).getTime()
);

setTransactions(formattedTransactions);
      console.log(
        "ENTRÉES CLIENT EN HISTORIQUE :",
        formattedTransactions.filter(
          (transaction) =>
            transaction.categoryCode === "customer_payment"
        )
      );
    } catch (error) {
      console.error("Erreur de chargement comptable :", error);
      setNotification(
        `Impossible de charger les données comptables. ${getErrorMessage(error)}`
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [role]);

  // Les transferts ne sont pas des entrées ou dépenses.
  // Les anciennes opérations "other" sont exclues du solde.
  const balance = useMemo(() => {
    return rawTransactions.reduce((total, transaction) => {
      if (
        transaction.status !== "confirmed" ||
        transaction.cash_holder !== "accountant" ||
        transaction.category === "other" ||
        transaction.category === "transfer"
      ) {
        return total;
      }

      return transaction.direction === "incoming"
        ? total + Number(transaction.amount || 0)
        : total - Number(transaction.amount || 0);
    }, 0);
  }, [rawTransactions]);

  const monthlyIncome = useMemo(() => {
    const month = today().slice(0, 7);

    return rawTransactions
      .filter(
        (transaction) =>
          transaction.status === "confirmed" &&
          transaction.cash_holder === "accountant" &&
          transaction.direction === "incoming" &&
          transaction.category === "customer_payment" &&
          transaction.transaction_date?.slice(0, 7) === month
      )
      .reduce(
        (total, transaction) => total + Number(transaction.amount || 0),
        0
      );
  }, [rawTransactions]);

  const monthlyExpenses = useMemo(() => {
    const month = today().slice(0, 7);

    return rawTransactions
      .filter(
        (transaction) =>
          transaction.status === "confirmed" &&
          transaction.cash_holder === "accountant" &&
          transaction.direction === "outgoing" &&
          transaction.category !== "transfer" &&
          transaction.category !== "other" &&
          transaction.transaction_date?.slice(0, 7) === month
      )
      .reduce(
        (total, transaction) => total + Number(transaction.amount || 0),
        0
      );
  }, [rawTransactions]);

  const pendingAmount = useMemo(() => {
    const legacyPending = rawTransactions
      .filter(
        (transaction) =>
          transaction.status === "pending" &&
          transaction.cash_holder === "accountant" &&
          transaction.direction === "outgoing"
      )
      .reduce(
        (total, transaction) => total + Number(transaction.amount || 0),
        0
      );

    const newPending = supplierPayments
      .filter((payment) => payment.status === "pending")
      .reduce((total, payment) => {
        const accountantFunds = paymentFunds
          .filter(
            (fund) =>
              fund.payment_id === payment.id &&
              fund.cash_holder === "accountant"
          )
          .reduce((sum, fund) => sum + Number(fund.amount || 0), 0);

        return total + accountantFunds;
      }, 0);

    return legacyPending + newPending;
  }, [rawTransactions, supplierPayments, paymentFunds]);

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
  console.log("TOTAL TRANSACTIONS :", transactions.length);
console.log("TOTAL AFFICHÉ :", filteredTransactions.length);
console.table(
  filteredTransactions.map((t) => ({
    reference: t.reference,
    date: t.date,
    category: t.category,
    direction: t.direction,
    amount: t.amount,
  }))
);

  const displayedBalance =
    actualCash?.accountant_cash_balance ?? balance;

  const handleCategoryChange = (category: Category) => {
    if (!isAdmin) return;

    setForm((previous) => ({
      ...previous,
      category,
      direction: "Sortie",
      party: "",
      amount: "",
      accountantFund: "",
      companyFund: "",
      cashHolder:
        category === "Transfert" ? "accountant" : previous.cashHolder,
    }));

    setAllocationDrafts([
      {
        purchaseId: "",
        allocationType: "goods",
        purchaseItemId: "",
        amount: "",
      },
    ]);
  };

  const resetForm = () => {
    setForm({
      category: "Paiement fournisseur",
      direction: "Sortie",
      party: "",
      amount: "",
      date: today(),
      paymentMethod: "Espèces",
      notes: "",
      cashHolder: "accountant",
      accountantFund: "",
      companyFund: "",
    });

    setAllocationDrafts([
      {
        purchaseId: "",
        allocationType: "goods",
        purchaseItemId: "",
        amount: "",
      },
    ]);
  };

  const updateAllocation = (
    index: number,
    updates: Partial<AllocationDraft>
  ) => {
    setAllocationDrafts((previous) =>
      previous.map((allocation, currentIndex) =>
        currentIndex === index
          ? { ...allocation, ...updates }
          : allocation
      )
    );
  };

  const addAllocation = () => {
    setAllocationDrafts((previous) => [
      ...previous,
      {
        purchaseId: "",
        allocationType: "goods",
        purchaseItemId: "",
        amount: "",
      },
    ]);
  };

  const removeAllocation = (index: number) => {
    setAllocationDrafts((previous) =>
      previous.filter((_, currentIndex) => currentIndex !== index)
    );
  };

  const getPurchaseItems = (purchaseId: string) =>
    purchaseItems.filter((item) => item.purchase_id === purchaseId);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!isAdmin || saving) return;

    setNotification("");

    const transactionDate = new Date(
      `${form.date}T12:00:00`
    ).toISOString();

    if (form.category === "Paiement fournisseur") {
      if (allocationDrafts.length === 0) {
        setNotification("Ajoutez au moins une allocation.");
        return;
      }

      const invalidAllocation = allocationDrafts.some((allocation) => {
        const amount = Number(allocation.amount);

        if (
          !allocation.purchaseId ||
          !Number.isFinite(amount) ||
          amount <= 0
        ) {
          return true;
        }

        if (allocation.allocationType === "transport") {
          return Boolean(allocation.purchaseItemId);
        }

        if (!allocation.purchaseItemId) return true;

        const item = purchaseItems.find(
          (purchaseItem) =>
            purchaseItem.id === allocation.purchaseItemId &&
            purchaseItem.purchase_id === allocation.purchaseId
        );

        return !item;
      });

      if (invalidAllocation) {
        setNotification(
          "Vérifiez chaque allocation : approvisionnement, article et montant sont obligatoires."
        );
        return;
      }

      const selectedPurchases = allocationDrafts
        .map((allocation) =>
          supplierPurchases.find(
            (purchase) => purchase.id === allocation.purchaseId
          )
        )
        .filter(Boolean) as SupplierPurchase[];

      if (selectedPurchases.length === 0) {
        setNotification("Aucun approvisionnement valide.");
        return;
      }

      const supplierId = selectedPurchases[0].supplierId;

      if (
        selectedPurchases.some(
          (purchase) => purchase.supplierId !== supplierId
        )
      ) {
        setNotification(
          "Un même paiement ne peut concerner que les achats d'un seul fournisseur."
        );
        return;
      }

      const total = totalAllocationAmount;

      if (!Number.isFinite(total) || total <= 0) {
        setNotification("Le montant total du paiement est invalide.");
        return;
      }

      if (
        Math.abs(totalFundAmount - total) > 0.01 ||
        accountantFundAmount < 0 ||
        companyFundAmount < 0 ||
        totalFundAmount <= 0
      ) {
        setNotification(
          "La répartition entre les deux caisses doit être égale au montant total des allocations."
        );
        return;
      }

      const funds = [
        ...(accountantFundAmount > 0
          ? [
              {
                cash_holder: "accountant",
                amount: accountantFundAmount,
              },
            ]
          : []),
        ...(companyFundAmount > 0
          ? [
              {
                cash_holder: "company",
                amount: companyFundAmount,
              },
            ]
          : []),
      ];

      const allocationsPayload = allocationDrafts.map((allocation) => ({
        purchase_id: allocation.purchaseId,
        allocation_type: allocation.allocationType,
        purchase_item_id:
          allocation.allocationType === "goods"
            ? allocation.purchaseItemId
            : null,
        stock_lot_id: null,
        amount: Number(allocation.amount),
      }));

      setSaving(true);

      try {
        const { error } = await supabase.rpc(
          "register_supplier_payment_operation",
          {
            p_supplier_id: supplierId,
            p_total_amount: total,
            p_funds: funds,
            p_allocations: allocationsPayload,
            p_payment_date: transactionDate,
            p_payment_method: form.paymentMethod,
            p_notes: form.notes.trim() || null,
          }
        );

        if (error) throw error;

        resetForm();
        setShowForm(false);

        await loadData();

        setNotification(
          "Paiement fournisseur enregistré en attente de confirmation."
        );
      } catch (error) {
        console.error("Erreur d'enregistrement du paiement :", error);

        setNotification(
          getErrorMessage(error)
            ? `Impossible d'enregistrer : ${getErrorMessage(error)}`
            : "Impossible d'enregistrer le paiement fournisseur."
        );
      } finally {
        setSaving(false);
      }

      return;
    }

    if (!form.party.trim()) {
      setNotification(
        "Veuillez renseigner le bénéficiaire, l'origine ou le motif."
      );
      return;
    }

    const ordinaryAmount = Number(form.amount);

    if (!Number.isFinite(ordinaryAmount) || ordinaryAmount <= 0) {
      setNotification("Veuillez saisir un montant valide.");
      return;
    }

    // Les dépenses ordinaires sont vérifiées sur le solde réel
    // de la caisse sélectionnée, sans déduire la réserve fournisseur.
    if (
      form.category !== "Transfert" &&
      form.direction === "Sortie"
    ) {
      const realCash =
        form.cashHolder === "company"
          ? actualCash?.company_cash_balance
          : actualCash?.accountant_cash_balance;

      if (realCash !== undefined && ordinaryAmount > realCash) {
        setNotification(
          `Trésorerie insuffisante. Solde réel de cette caisse : ${formatAmount(realCash)}.`
        );
        return;
      }
    }

    setSaving(true);

    try {
      // TRANSFERT INTERNE :
      // la fonction SQL crée les deux mouvements liés.
      // La caisse sélectionnée est la source.
      if (form.category === "Transfert") {
        const { error } = await supabase.rpc(
          "register_accounting_transfer",
          {
            p_amount: ordinaryAmount,
            p_transaction_date: transactionDate,
            p_party: form.party.trim(),
            p_payment_method: form.paymentMethod,
            p_notes: form.notes.trim() || null,
            p_from_cash_holder: form.cashHolder,
          }
        );

        if (error) throw error;

        resetForm();
        setShowForm(false);

        await loadData();

        setNotification(
          "Transfert enregistré en attente de confirmation."
        );

        return;
      }

      // Opération ordinaire : dépense ou autre sortie.
      const { error } = await supabase
        .from("accounting_transactions")
        .insert({
          category: getCategoryValue(form.category),
          direction: form.direction === "Entrée" ? "incoming" : "outgoing",
          status: form.direction === "Sortie" ? "pending" : "confirmed",
          amount: ordinaryAmount,
          transaction_date: transactionDate,
          supplier_purchase_id: null,
          supplier_payment_id: null,
          order_id: null,
          party: form.party.trim(),
          payment_method: form.paymentMethod,
          notes: form.notes.trim() || null,
          description: form.notes.trim() || null,
          cash_holder: form.cashHolder,
        });

      if (error) throw error;

      resetForm();
      setShowForm(false);

      await loadData();

      setNotification(
        form.direction === "Sortie"
          ? "Sortie enregistrée en attente de vérification."
          : "Entrée enregistrée avec succès."
      );
    } catch (error) {
      console.error("Erreur d'enregistrement :", error);

      setNotification(
        getErrorMessage(error)
          ? `Impossible d'enregistrer : ${getErrorMessage(error)}`
          : "Impossible d'enregistrer l'opération."
      );
    } finally {
      setSaving(false);
    }
  };

  const confirmTransaction = async (transaction: Transaction) => {
    if (!isAdmin || saving) return;

    if (transaction.status !== "En attente") {
      setNotification("Cette opération n'est plus en attente.");
      return;
    }

    setSaving(true);
    setNotification("");

    try {
      if (transaction.supplierOperationId) {
        const { error } = await supabase.rpc(
          "confirm_supplier_payment_operation",
          {
            p_payment_id: transaction.supplierOperationId,
          }
        );

        if (error) throw error;
      } else if (transaction.category === "Paiement fournisseur") {
        // Anciennes opérations uniquement.
        const { error } = await supabase.rpc(
          "confirm_supplier_payment",
          {
            p_transaction_id: transaction.id,
          }
        );

        if (error) throw error;
      } else if (transaction.category === "Transfert") {
        if (!transaction.transferId) {
          throw new Error("Identifiant du transfert manquant.");
        }

        // Confirme simultanément la sortie et l'entrée.
        const { error } = await supabase.rpc(
          "confirm_accounting_transfer",
          {
            p_transfer_id: transaction.transferId,
          }
        );

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("accounting_transactions")
          .update({ status: "confirmed" })
          .eq("id", transaction.id)
          .eq("status", "pending");

        if (error) throw error;
      }

      setSelectedTransaction(null);

      await loadData();

      setNotification("Opération confirmée avec succès.");
    } catch (error) {
      console.error("Erreur de confirmation :", error);

      setNotification(
        getErrorMessage(error)
          ? `Impossible de confirmer : ${getErrorMessage(error)}`
          : "Impossible de confirmer cette opération."
      );
    } finally {
      setSaving(false);
    }
  };

  const cancelTransaction = async (transaction: Transaction) => {
    if (!isAdmin || saving) return;

    if (transaction.status !== "En attente") {
      setNotification("Cette opération n'est plus en attente.");
      return;
    }

    setSaving(true);
    setNotification("");

    try {
      if (transaction.supplierOperationId) {
        const { error } = await supabase.rpc(
          "cancel_supplier_payment_operation",
          { p_payment_id: transaction.supplierOperationId }
        );
        if (error) throw error;
      } else if (transaction.category === "Transfert") {
        if (!transaction.transferId) {
          throw new Error("Identifiant du transfert manquant.");
        }

        const { error } = await supabase
          .from("accounting_transactions")
          .update({ status: "cancelled" })
          .eq("transfer_id", transaction.transferId)
          .eq("status", "pending");
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("accounting_transactions")
          .update({ status: "cancelled" })
          .eq("id", transaction.id)
          .eq("status", "pending");
        if (error) throw error;
      }

      setSelectedTransaction(null);
      await loadData();
      setNotification("Opération annulée. Aucun mouvement de trésorerie n'a été effectué.");
    } catch (error) {
      console.error("Erreur d'annulation :", error);
      setNotification(
        getErrorMessage(error)
          ? `Impossible d'annuler : ${getErrorMessage(error)}`
          : "Impossible d'annuler cette opération."
      );
    } finally {
      setSaving(false);
    }
  };

  const selectedOperationAllocations = selectedTransaction?.supplierOperationId
    ? paymentAllocations.filter(
        (allocation) =>
          allocation.payment_id === selectedTransaction.supplierOperationId
      )
    : [];

  const selectedOperationFunds = selectedTransaction?.supplierOperationId
    ? paymentFunds.filter(
        (fund) => fund.payment_id === selectedTransaction.supplierOperationId
      )
    : [];

  const transferDestination =
    selectedTransaction?.cashHolder === "accountant"
      ? "Vary Hikari"
      : "Comptable";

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

      {canSeeCashAllocation && (
        <section className="comptabilite-allocation">
          <div className="comptabilite-allocation-header">
            <div>
              <h3>Répartition des trésoreries</h3>
            </div>
            <span>Calculée automatiquement</span>
          </div>

          <div className="comptabilite-allocation-grid">
            <div className="comptabilite-allocation-card supplier">
              <div className="comptabilite-allocation-label">
                <span>Trésorerie du comptable</span>
                <Wallet size={16} />
              </div>

              <strong>
                {loading || !actualCash
                  ? "..."
                  : formatAmount(actualCash.accountant_cash_balance)}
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
                    <span>Disponible hors réserve</span>
                  </div>
                  <strong>
                    {loading || !actualCash || !cashPosition
                      ? "..."
                      : formatAmount(
                          actualCash.accountant_cash_balance -
                            cashPosition.accountant_supplier_reserve
                        )}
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

            <div className="comptabilite-allocation-card available">
              <div className="comptabilite-allocation-label">
                <span>Trésorerie Vary Hikari</span>
                <TrendingUp size={16} />
              </div>

              <strong>
                {loading || !actualCash
                  ? "..."
                  : formatAmount(actualCash.company_cash_balance)}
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
                    <span>Disponible hors réserve</span>
                  </div>
                  <strong>
                    {loading || !actualCash || !cashPosition
                      ? "..."
                      : formatAmount(
                          actualCash.company_cash_balance -
                            cashPosition.company_supplier_reserve
                        )}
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

          <div className="comptabilite-allocation-details">
            <div>
              <div className="comptabilite-allocation-detail-label">
                <Wallet size={14} />
                <span>Trésorerie globale</span>
              </div>
              <strong>
                {loading || !actualCash || !cashPosition
                  ? "..."
                  : formatAmount(actualCash.total_cash_balance)}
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
                <span>Disponible hors réserve global</span>
              </div>
              <strong>
                {loading || !actualCash || !cashPosition
                  ? "..."
                  : formatAmount(
                      actualCash.total_cash_balance -
                        cashPosition.supplier_reserve
                    )}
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
                Dette suivie séparément de la trésorerie réelle.
              </p>
            </div>
          </div>

          <p className="comptabilite-allocation-note">
            Le disponible hors réserve correspond à la trésorerie réelle moins
            la réserve fournisseur. La réserve est informative et ne bloque pas
            les dépenses.
          </p>
        </section>
      )}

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
            <span>En attente (comptable)</span>
            <h3>{loading ? "..." : formatAmount(pendingAmount)}</h3>
          </div>
        </div>
      </div>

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
                      {transaction.category} · {transaction.direction} ·{" "}
                      {transaction.cashHolder === "company"
                        ? "Caisse Vary Hikari"
                        : transaction.cashHolder === "mixed"
                          ? "Deux caisses"
                          : "Caisse comptable"}
                      {transaction.category === "Transfert"
                        ? ` → ${transaction.cashHolder === "accountant" ? "Vary Hikari" : "Comptable"}`
                        : ""}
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
                  <>
                    <div className="comptabilite-field">
                      <label>
                        {form.category === "Transfert"
                          ? "Caisse source"
                          : "Caisse concernée"}
                      </label>
                      <select
                        value={form.cashHolder}
                        onChange={(event) =>
                          setForm((previous) => ({
                            ...previous,
                            cashHolder: event.target.value as CashHolder,
                          }))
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

                      {actualCash && (
                        <span className="comptabilite-field-hint">
                          Solde réel de cette caisse :{" "}
                          <strong>
                            {formatAmount(selectedCashBalance)}
                          </strong>
                        </span>
                      )}
                    </div>

                    <div className="comptabilite-field">
                      <label>
                        {form.category === "Transfert"
                          ? "Motif du transfert"
                          : form.direction === "Entrée"
                            ? "Origine"
                            : "Bénéficiaire / Motif"}
                      </label>
                      <input
                        type="text"
                        placeholder={
                          form.category === "Transfert"
                            ? "Ex : Versement à Vary Hikari"
                            : "Nom ou description..."
                        }
                        value={form.party}
                        onChange={(event) =>
                          setForm((previous) => ({
                            ...previous,
                            party: event.target.value,
                          }))
                        }
                        required
                        disabled={saving}
                      />
                    </div>

                    <div className="comptabilite-form-row">
                      <div className="comptabilite-field">
                        <label>Montant (Ar)</label>
                        <input
                          className="comptabilite-ordinary-amount"
                          type="number"
                          min="1"
                          step="any"
                          placeholder="Ex : 150000"
                          value={form.amount}
                          onChange={(event) =>
                            setForm((previous) => ({
                              ...previous,
                              amount: event.target.value,
                            }))
                          }
                          required
                          disabled={saving}
                        />
                      </div>

                      <div className="comptabilite-field">
                        <label>Date</label>
                        <input
                          type="date"
                          value={form.date}
                          onChange={(event) =>
                            setForm((previous) => ({
                              ...previous,
                              date: event.target.value,
                            }))
                          }
                          required
                          disabled={saving}
                        />
                      </div>
                    </div>

                    {form.category === "Transfert" && (
                      <div className="comptabilite-confirm-info">
                        <Clock size={15} />
                        <span>
                          Le transfert partira de la caisse sélectionnée vers
                          l'autre caisse. Il restera en attente jusqu'à sa
                          confirmation. Les deux caisses seront mises à jour
                          ensemble.
                        </span>
                      </div>
                    )}

                    {form.category !== "Transfert" &&
                      form.direction === "Sortie" && (
                        <div className="comptabilite-confirm-info">
                          <ShieldCheck size={15} />
                          <span>
                            La vérification utilise la trésorerie réellement
                            détenue dans cette caisse, sans déduire la réserve
                            fournisseur.
                          </span>
                        </div>
                      )}
                  </>
                )}

                {form.category === "Paiement fournisseur" && (
                  <>
                    <div className="comptabilite-confirm-info">
                      <ShieldCheck size={15} />
                      <span>
                        Le paiement sera d'abord enregistré en attente. Il ne
                        diminuera aucune caisse avant sa confirmation.
                      </span>
                    </div>

                    <div className="comptabilite-field">
                      <label>Date du paiement</label>
                      <input
                        type="date"
                        value={form.date}
                        onChange={(event) =>
                          setForm((previous) => ({
                            ...previous,
                            date: event.target.value,
                          }))
                        }
                        required
                        disabled={saving}
                      />
                    </div>

                    <div className="comptabilite-field">
                      <label>Répartition des achats à régler</label>
                      <span className="comptabilite-field-hint">
                        Un paiement peut couvrir plusieurs achats du même
                        fournisseur et plusieurs articles.
                      </span>
                    </div>

                    {allocationDrafts.map((allocation, index) => {
                      const purchase = supplierPurchases.find(
                        (item) => item.id === allocation.purchaseId
                      );

                      const items = getPurchaseItems(allocation.purchaseId);

                      return (
                        <div
                          className="comptabilite-purchase-summary"
                          key={index}
                        >
                          <div className="comptabilite-field">
                            <label>Approvisionnement</label>
                            <select
                              value={allocation.purchaseId}
                              onChange={(event) => {
                                const purchaseId = event.target.value;

                                updateAllocation(index, {
                                  purchaseId,
                                  purchaseItemId: "",
                                });
                              }}
                              required
                              disabled={saving}
                            >
                              <option value="">
                                Sélectionner un approvisionnement
                              </option>

                              {supplierPurchases
                                .filter((item) => item.availableAmount > 0)
                                .map((item) => (
                                  <option
                                    key={item.id}
                                    value={item.id}
                                  >
                                    {item.reference} — {item.supplierName}
                                  </option>
                                ))}
                            </select>
                          </div>

                          {purchase && (
                            <>
                              <div className="comptabilite-allocation-details">
                                <div>
                                  <span>Dette produits restante</span>
                                  <strong>
                                    {formatAmount(
                                      Math.max(
                                        0,
                                        purchase.goodsTotal -
                                          purchase.goodsPaid
                                      )
                                    )}
                                  </strong>
                                </div>

                                <div>
                                  <span>Dette transport restante</span>
                                  <strong>
                                    {formatAmount(
                                      Math.max(
                                        0,
                                        purchase.transportCost -
                                          purchase.transportPaid
                                      )
                                    )}
                                  </strong>
                                </div>

                                <div>
                                  <span>En attente</span>
                                  <strong>
                                    {formatAmount(purchase.pendingAmount)}
                                  </strong>
                                </div>
                              </div>

                              <div className="comptabilite-field">
                                <label>Type de dette</label>
                                <select
                                  value={allocation.allocationType}
                                  onChange={(event) =>
                                    updateAllocation(index, {
                                      allocationType: event.target.value as AllocationType,
                                      purchaseItemId: "",
                                    })
                                  }
                                  disabled={saving}
                                >
                                  <option value="goods">
                                    Paiement des produits
                                  </option>
                                  <option value="transport">
                                    Paiement du transport
                                  </option>
                                </select>
                              </div>

                              {allocation.allocationType === "goods" ? (
                                <div className="comptabilite-field">
                                  <label>Article concerné</label>
                                  <select
                                    value={allocation.purchaseItemId}
                                    onChange={(event) =>
                                      updateAllocation(index, {
                                        purchaseItemId: event.target.value,
                                      })
                                    }
                                    required
                                    disabled={saving}
                                  >
                                    <option value="">
                                      Sélectionner un article
                                    </option>

                                    {items.map((item) => (
                                      <option key={item.id} value={item.id}>
                                        {item.productName} —{" "}
                                        {formatAmount(item.total_cost)}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              ) : (
                                <div className="comptabilite-confirm-info">
                                  <Truck size={15} />
                                  <span>
                                    Le transport est rattaché directement à cet
                                    approvisionnement. Aucun article ni lot
                                    n'est nécessaire.
                                  </span>
                                </div>
                              )}
                            </>
                          )}

                          <div className="comptabilite-field">
                            <label>Montant affecté (Ar)</label>
                            <input
                              type="number"
                              min="1"
                              step="any"
                              placeholder="Ex : 100000"
                              value={allocation.amount}
                              onChange={(event) =>
                                updateAllocation(index, {
                                  amount: event.target.value,
                                })
                              }
                              required
                              disabled={saving || !purchase}
                            />
                          </div>

                          {allocationDrafts.length > 1 && (
                            <button
                              type="button"
                              className="comptabilite-cancel-button"
                              onClick={() => removeAllocation(index)}
                              disabled={saving}
                            >
                              <Trash2 size={14} />
                              Retirer cette allocation
                            </button>
                          )}
                        </div>
                      );
                    })}

                    <button
                      type="button"
                      className="comptabilite-add-button"
                      onClick={addAllocation}
                      disabled={saving}
                    >
                      <Plus size={14} />
                      Ajouter un autre achat
                    </button>

                    <div className="comptabilite-purchase-summary">
                      <div>
                        <span>Montant total du paiement</span>
                        <strong>
                          {formatAmount(totalAllocationAmount)}
                        </strong>
                      </div>
                    </div>

                    <div className="comptabilite-field">
                      <label>Financement par caisse</label>
                      <span className="comptabilite-field-hint">
                        Tu peux utiliser une seule caisse ou répartir le
                        paiement entre les deux.
                      </span>
                    </div>

                    <div className="comptabilite-form-row">
                      <div className="comptabilite-field">
                        <label>Caisse comptable (Ar)</label>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          placeholder="0"
                          value={form.accountantFund}
                          onChange={(event) =>
                            setForm((previous) => ({
                              ...previous,
                              accountantFund: event.target.value,
                            }))
                          }
                          disabled={saving}
                        />
                        {actualCash && (
                          <span className="comptabilite-field-hint">
                            Solde réel :{" "}
                            {formatAmount(actualCash.accountant_cash_balance)}
                          </span>
                        )}
                      </div>

                      <div className="comptabilite-field">
                        <label>Caisse Vary Hikari (Ar)</label>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          placeholder="0"
                          value={form.companyFund}
                          onChange={(event) =>
                            setForm((previous) => ({
                              ...previous,
                              companyFund: event.target.value,
                            }))
                          }
                          disabled={saving}
                        />
                        {actualCash && (
                          <span className="comptabilite-field-hint">
                            Solde réel :{" "}
                            {formatAmount(actualCash.company_cash_balance)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="comptabilite-purchase-summary">
                      <div>
                        <span>Total des allocations</span>
                        <strong>
                          {formatAmount(totalAllocationAmount)}
                        </strong>
                      </div>

                      <div>
                        <span>Total des deux caisses</span>
                        <strong>
                          {formatAmount(totalFundAmount)}
                        </strong>
                      </div>

                      <div className="available">
                        <span>Écart à répartir</span>
                        <strong>
                          {formatAmount(
                            totalAllocationAmount - totalFundAmount
                          )}
                        </strong>
                      </div>
                    </div>
                  </>
                )}

                <div className="comptabilite-field">
                  <label>Mode de paiement</label>
                  <select
                    value={form.paymentMethod}
                    onChange={(event) =>
                      setForm((previous) => ({
                        ...previous,
                        paymentMethod: event.target.value,
                      }))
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

                <div className="comptabilite-field">
                  <label>Notes (facultatif)</label>
                  <textarea
                    rows={3}
                    placeholder="Ajouter une précision..."
                    value={form.notes}
                    onChange={(event) =>
                      setForm((previous) => ({
                        ...previous,
                        notes: event.target.value,
                      }))
                    }
                    disabled={saving}
                  />
                </div>
              </div>

              <div className="comptabilite-modal-footer">
                <button
                  type="button"
                  className="comptabilite-cancel-button"
                  onClick={() => !saving && setShowForm(false)}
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
                      (
                        allocationDrafts.length === 0 ||
                        totalAllocationAmount <= 0 ||
                        Math.abs(totalFundAmount - totalAllocationAmount) > 0.01
                      ))
                  }
                >
                  {saving ? "Enregistrement..." : "Enregistrer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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
                onClick={() => !saving && setSelectedTransaction(null)}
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
                      : selectedTransaction.cashHolder === "mixed"
                        ? "Comptable et Vary Hikari"
                        : "Comptable"}
                  </strong>
                </div>

                {selectedTransaction.category === "Transfert" && (
                  <div>
                    <span>Destination</span>
                    <strong>{transferDestination}</strong>
                  </div>
                )}

                <div>
                  <span>
                    {selectedTransaction.category === "Transfert"
                      ? "Motif"
                      : selectedTransaction.direction === "Entrée"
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

                {selectedTransaction.supplierOperationId && (
                  <>
                    <div>
                      <span>Référence du paiement fournisseur</span>
                      <strong>{selectedTransaction.reference}</strong>
                    </div>

                    <div>
                      <span>Répartition des caisses</span>
                      <strong>
                        {selectedOperationFunds
                          .map(
                            (fund) =>
                              `${
                                fund.cash_holder === "company"
                                  ? "Vary Hikari"
                                  : "Comptable"
                              } : ${formatAmount(Number(fund.amount))}`
                          )
                          .join(" · ")}
                      </strong>
                    </div>

                    <div className="comptabilite-detail-full">
                      <span>Répartition entre approvisionnements</span>
                      {selectedOperationAllocations.map((allocation) => {
                        const purchase = supplierPurchases.find(
                          (item) => item.id === allocation.purchase_id
                        );

                        return (
                          <strong key={allocation.id}>
                            {purchase?.reference || "Approvisionnement"} ·{" "}
                            {allocation.allocation_type === "goods"
                              ? "Produits"
                              : "Transport"}{" "}
                            : {formatAmount(Number(allocation.amount))}
                          </strong>
                        );
                      })}
                    </div>
                  </>
                )}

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
                      ? selectedTransaction.category === "Transfert"
                        ? "Vérifie que le transfert a réellement été effectué avant de confirmer. Les deux caisses seront mises à jour ensemble."
                        : "Vérifie que l'argent a réellement été reçu ou envoyé avant de confirmer cette opération."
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
                  className="comptabilite-cancel-button"
                  onClick={() => cancelTransaction(selectedTransaction)}
                  disabled={saving}
                >
                  <X size={14} />
                  Annuler l'opération
                </button>
              )}

              {isAdmin && selectedTransaction.status === "En attente" && (
                <button
                  className="comptabilite-submit-button"
                  onClick={() => confirmTransaction(selectedTransaction)}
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
