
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
  ClipboardList,
  RefreshCw,
  Check,
} from "lucide-react";

import { useAuth } from "../../contexts/AuthContext";
import { supabase } from "../../lib/supabase";

import "./Fournisseurs.scss";

// ======================================================
// TYPES
// ======================================================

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

type Product = {
  id: string;
  name: string;
  unit: string;
  is_active: boolean;
};

type PurchaseItem = {
  id: string;
  product_id: string;
  productName: string;
  quantity: number;
  receivedQuantity: number;
  remainingQuantity: number;
  unitCost: number;
  totalCost: number;
  unit: string;
};

type PurchasePayment = {
  id: string;
  amount: number;
  status: "pending" | "confirmed";
  transactionDate: string;
  paymentMethod: string;
  notes: string;
  allocationType?: "goods" | "transport" | "legacy";
};

type Purchase = {
  id: string;
  reference: string;
  supplier_id: string;
  supplierName: string;
  purchase_date: string;
  received_at: string | null;
  status: string;
  notes: string;
  transportCost: number;
  productTotal: number;
  total: number;
  paidAmount: number;
  pendingAmount: number;
  remainingAmount: number;
  availableAmount: number;
  goodsPaid: number;
  transportPaid: number;
  goodsPending: number;
  transportPending: number;
  goodsRemaining: number;
  transportRemaining: number;
  payments: PurchasePayment[];
  items: PurchaseItem[];
};

type PurchaseFormItem = {
  productId: string;
  quantity: string;
  unitCost: string;
};

type PurchaseForm = {
  supplierId: string;
  purchaseDate: string;
  transportCost: string;
  notes: string;
  items: PurchaseFormItem[];
};

type Notification = {
  type: "success" | "error";
  message: string;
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

const createEmptyPurchaseItem = (): PurchaseFormItem => ({
  productId: "",
  quantity: "",
  unitCost: "",
});

const createEmptyPurchaseForm = (): PurchaseForm => ({
  supplierId: "",
  purchaseDate: new Date().toLocaleDateString("sv-SE"),
  transportCost: "0",
  notes: "",
  items: [createEmptyPurchaseItem()],
});

// ======================================================
// HELPERS
// ======================================================

const formatAmount = (amount: number) =>
  `${amount.toLocaleString("fr-FR")} Ar`;

const formatDate = (date: string) => {
  if (!date) return "—";

  return new Date(`${date.slice(0, 10)}T00:00:00`).toLocaleDateString(
    "fr-FR"
  );
};

const getStatusLabel = (status: string) => {
  switch (status) {
    case "received":
      return "Réceptionné";
    case "partially_received":
      return "Partiellement réceptionné";
    case "cancelled":
      return "Annulé";
    case "pending":
      return "En attente";
    default:
      return status;
  }
};

const getStatusClass = (status: string) => {
  switch (status) {
    case "received":
      return "received";
    case "partially_received":
      return "partial";
    case "cancelled":
      return "cancelled";
    default:
      return "pending";
  }
};

// ======================================================
// COMPONENT
// ======================================================

function Fournisseurs() {
  const { isAdmin } = useAuth();

  // FOURNISSEURS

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

  // SUPPRESSION FOURNISSEUR

  const [deletingSupplier, setDeletingSupplier] =
    useState<Supplier | null>(null);

  const [savingDelete, setSavingDelete] = useState(false);

  // PRODUITS

  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);

  // ACHATS

  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [loadingPurchases, setLoadingPurchases] = useState(false);
  const [showPurchaseForm, setShowPurchaseForm] = useState(false);

  // Achat individuel sélectionné pour affichage
  const [selectedPurchase, setSelectedPurchase] =
    useState<Purchase | null>(null);

  const [purchaseForm, setPurchaseForm] = useState<PurchaseForm>(
    createEmptyPurchaseForm()
  );

  const [savingPurchase, setSavingPurchase] = useState(false);

  // RÉCEPTION

  const [receivingPurchase, setReceivingPurchase] =
    useState<Purchase | null>(null);

  const [receivedQuantities, setReceivedQuantities] = useState<
    Record<string, string>
  >({});

  const [savingReception, setSavingReception] = useState(false);

  // NOTIFICATIONS

  const [notification, setNotification] =
    useState<Notification | null>(null);

  const [error, setError] = useState("");

  const showNotification = (
    type: "success" | "error",
    message: string
  ) => {
    setNotification({ type, message });
  };

  // ==================================================
  // CHARGEMENT DES FOURNISSEURS
  // ==================================================

  const loadSuppliers = useCallback(async () => {
    setLoading(true);

    const { data, error } = await supabase
      .from("suppliers")
      .select(
        "id, name, contact, phone, email, address, notes, status"
      )
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Erreur chargement fournisseurs :", error);

      showNotification(
        "error",
        "Impossible de charger les fournisseurs."
      );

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

  // ==================================================
  // CHARGEMENT DES PRODUITS
  // ==================================================

  const loadProducts = useCallback(async () => {
    setLoadingProducts(true);

    const { data, error } = await supabase
      .from("products")
      .select("id, name, unit, is_active")
      .eq("is_active", true)
      .order("name");

    if (error) {
      console.error("Erreur chargement produits :", error);

      showNotification(
        "error",
        "Impossible de charger les produits."
      );

      setLoadingProducts(false);
      return;
    }

    setProducts(data ?? []);
    setLoadingProducts(false);
  }, []);

  // ==================================================
  // CHARGEMENT DES ACHATS
  // ==================================================

  const loadPurchases = useCallback(async () => {
    setLoadingPurchases(true);

    const { data: purchaseData, error: purchaseError } =
      await supabase
        .from("supplier_purchases")
        .select(
          "id, reference, supplier_id, purchase_date, received_at, status, notes, transport_cost"
        )
        .order("purchase_date", { ascending: false });

    if (purchaseError) {
      console.error("Erreur chargement achats :", purchaseError);

      showNotification(
        "error",
        "Impossible de charger les achats fournisseurs."
      );

      setLoadingPurchases(false);
      return;
    }

    if (!purchaseData || purchaseData.length === 0) {
      setPurchases([]);
      setLoadingPurchases(false);
      return;
    }

    const purchaseIds = purchaseData.map((purchase) => purchase.id);

    const supplierIds = [
      ...new Set(purchaseData.map((purchase) => purchase.supplier_id)),
    ];

    // LIGNES DES ACHATS

    const { data: itemData, error: itemError } = await supabase
      .from("supplier_purchase_items")
      .select(
        "id, purchase_id, product_id, quantity, received_quantity, unit_cost, total_cost"
      )
      .in("purchase_id", purchaseIds);

    if (itemError) {
      console.error("Erreur lignes achats :", itemError);

      showNotification(
        "error",
        "Impossible de charger les détails des achats."
      );

      setLoadingPurchases(false);
      return;
    }

    // FOURNISSEURS

    const { data: supplierData, error: supplierError } =
      await supabase
        .from("suppliers")
        .select("id, name")
        .in("id", supplierIds);

    if (supplierError) {
      console.error("Erreur fournisseurs achats :", supplierError);
    }

    // PRODUITS

    const productIds = [
      ...new Set((itemData ?? []).map((item) => item.product_id)),
    ];

    let productData: {
      id: string;
      name: string;
      unit: string;
    }[] = [];

    if (productIds.length > 0) {
      const { data, error } = await supabase
        .from("products")
        .select("id, name, unit")
        .in("id", productIds);

      if (error) {
        console.error("Erreur produits achats :", error);
      } else {
        productData = data ?? [];
      }
    }

    // PAIEMENTS HISTORIQUES (ANCIEN SYSTÈME)
    const { data: paymentData, error: paymentError } =
      await supabase
        .from("accounting_transactions")
        .select(
          "id, supplier_purchase_id, amount, status, transaction_date, payment_method, notes"
        )
        .in("supplier_purchase_id", purchaseIds)
        .eq("category", "supplier_payment")
        .eq("direction", "outgoing");

    if (paymentError) {
      console.error("Erreur paiements historiques :", paymentError);
      showNotification(
        "error",
        "Les achats sont chargés, mais les anciens paiements n'ont pas pu être récupérés."
      );
    }

    // NOUVEAU SYSTÈME : une opération peut être répartie sur plusieurs achats.
    const { data: allocationData, error: allocationError } = await supabase
      .from("supplier_payment_allocations")
      .select("id, payment_id, purchase_id, allocation_type, amount")
      .in("purchase_id", purchaseIds);

    if (allocationError) {
      console.error("Erreur allocations paiements :", allocationError);
      showNotification(
        "error",
        "Les allocations des nouveaux paiements n'ont pas pu être récupérées."
      );
    }

    const paymentOperationIds = [
      ...new Set((allocationData ?? []).map((allocation) => allocation.payment_id)),
    ];

    let operationData: {
      id: string;
      payment_date: string;
      status: string;
      payment_method: string | null;
      notes: string | null;
    }[] = [];

    if (paymentOperationIds.length > 0) {
      const { data, error } = await supabase
        .from("supplier_payments")
        .select("id, payment_date, status, payment_method, notes")
        .in("id", paymentOperationIds)
        .neq("status", "cancelled");

      if (error) {
        console.error("Erreur opérations paiements :", error);
        showNotification(
          "error",
          "Les détails des nouveaux paiements fournisseurs n'ont pas pu être récupérés."
        );
      } else {
        operationData = data ?? [];
      }
    }

    // CONSTRUCTION DES ACHATS

    const formattedPurchases: Purchase[] = purchaseData.map(
      (purchase) => {
        const purchaseItems = (itemData ?? [])
          .filter((item) => item.purchase_id === purchase.id)
          .map((item) => {
            const product = productData.find(
              (product) => product.id === item.product_id
            );

            const quantity = Number(item.quantity);
            const receivedQuantity = Number(
              item.received_quantity ?? 0
            );

            const unitCost = Number(item.unit_cost);

            const totalCost =
              item.total_cost !== null
                ? Number(item.total_cost)
                : quantity * unitCost;

            return {
              id: item.id,
              product_id: item.product_id,
              productName: product?.name ?? "Produit inconnu",
              quantity,
              receivedQuantity,
              remainingQuantity: Math.max(
                0,
                quantity - receivedQuantity
              ),
              unitCost,
              totalCost,
              unit: product?.unit ?? "",
            };
          });

        const supplier = (supplierData ?? []).find(
          (supplier) => supplier.id === purchase.supplier_id
        );

        const productTotal = purchaseItems.reduce(
          (sum, item) => sum + item.totalCost,
          0
        );

        const transportCost = Number(purchase.transport_cost ?? 0);
        const total = productTotal + transportCost;

        // Paiements historiques : leur ancienne affectation est conservée.
        const legacyPayments: PurchasePayment[] = (paymentData ?? [])
          .filter((payment) => payment.supplier_purchase_id === purchase.id)
          .map((payment) => ({
            id: payment.id,
            amount: Number(payment.amount),
            status: payment.status as "pending" | "confirmed",
            transactionDate: payment.transaction_date,
            paymentMethod: payment.payment_method ?? "Non précisé",
            notes: payment.notes ?? "",
            allocationType: "legacy",
          }));

        // Nouveaux paiements : seule la part affectée à cet achat est affichée.
        const newPayments: PurchasePayment[] = (allocationData ?? [])
          .filter((allocation) => allocation.purchase_id === purchase.id)
          .flatMap((allocation) => {
            const operation = operationData.find(
              (payment) => payment.id === allocation.payment_id
            );
            if (!operation) return [];
            return [{
              id: `${allocation.id}`,
              amount: Number(allocation.amount),
              status: operation.status as "pending" | "confirmed",
              transactionDate: operation.payment_date,
              paymentMethod: operation.payment_method ?? "Non précisé",
              notes: operation.notes ?? "",
              allocationType: allocation.allocation_type as "goods" | "transport",
            }];
          });

        const payments = [...legacyPayments, ...newPayments].sort(
          (a, b) =>
            new Date(b.transactionDate).getTime() -
            new Date(a.transactionDate).getTime()
        );

        const paidAmount = payments
          .filter((payment) => payment.status === "confirmed")
          .reduce((sum, payment) => sum + payment.amount, 0);

        const pendingAmount = payments
          .filter((payment) => payment.status === "pending")
          .reduce((sum, payment) => sum + payment.amount, 0);

        // Les anciennes écritures n'avaient pas de ventilation détaillée.
        // Elles sont imputées aux produits en premier, puis au transport,
        // comme dans la vue comptable Supabase.
        const legacyPaid = payments
          .filter((payment) => payment.status === "confirmed" && payment.allocationType === "legacy")
          .reduce((sum, payment) => sum + payment.amount, 0);
        const newGoodsPaid = payments
          .filter((payment) => payment.status === "confirmed" && payment.allocationType === "goods")
          .reduce((sum, payment) => sum + payment.amount, 0);
        const newTransportPaid = payments
          .filter((payment) => payment.status === "confirmed" && payment.allocationType === "transport")
          .reduce((sum, payment) => sum + payment.amount, 0);
        const goodsPending = payments
          .filter((payment) => payment.status === "pending" && (payment.allocationType === "goods" || payment.allocationType === "legacy"))
          .reduce((sum, payment) => sum + payment.amount, 0);
        const transportPending = payments
          .filter((payment) => payment.status === "pending" && payment.allocationType === "transport")
          .reduce((sum, payment) => sum + payment.amount, 0);

        const goodsPaid = Math.min(productTotal, legacyPaid) + newGoodsPaid;
        const transportPaid = Math.max(0, legacyPaid - productTotal) + newTransportPaid;
        const goodsRemaining = Math.max(0, productTotal - goodsPaid);
        const transportRemaining = Math.max(0, transportCost - transportPaid);

        const remainingAmount = Math.max(0, total - paidAmount);
        const availableAmount = Math.max(0, total - paidAmount - pendingAmount);

        return {
          id: purchase.id,
          reference: purchase.reference,
          supplier_id: purchase.supplier_id,
          supplierName: supplier?.name ?? "Fournisseur inconnu",
          purchase_date: purchase.purchase_date,
          received_at: purchase.received_at,
          status: purchase.status,
          notes: purchase.notes ?? "",
          productTotal,
          transportCost,
          total,
          paidAmount,
          pendingAmount,
          remainingAmount,
          availableAmount,
          goodsPaid,
          transportPaid,
          goodsPending,
          transportPending,
          goodsRemaining,
          transportRemaining,
          payments,
          items: purchaseItems,
        };
      }
    );

    setPurchases(formattedPurchases);
    setLoadingPurchases(false);

    // Actualiser également l'achat ouvert, si nécessaire.
    setSelectedPurchase((previous) => {
      if (!previous) return null;

      return (
        formattedPurchases.find(
          (purchase) => purchase.id === previous.id
        ) ?? null
      );
    });
  }, []);

  useEffect(() => {
    void loadSuppliers();
    void loadProducts();
    void loadPurchases();
  }, [loadSuppliers, loadProducts, loadPurchases]);

  // ==================================================
  // RECHERCHE ET STATISTIQUES
  // ==================================================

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

  const pendingCount = purchases.filter(
    (purchase) => purchase.status === "pending"
  ).length;

  const partialCount = purchases.filter(
    (purchase) => purchase.status === "partially_received"
  ).length;

  const receivedCount = purchases.filter(
    (purchase) => purchase.status === "received"
  ).length;

  const totalPurchaseAmount = purchases
    .filter((purchase) => purchase.status !== "cancelled")
    .reduce((sum, purchase) => sum + purchase.total, 0);

  // ==================================================
  // HISTORIQUE DU FOURNISSEUR SÉLECTIONNÉ
  // ==================================================

  const supplierPurchaseHistory = useMemo(() => {
    if (!selectedSupplier) return [];

    return purchases.filter(
      (purchase) => purchase.supplier_id === selectedSupplier.id
    );
  }, [purchases, selectedSupplier]);

  const supplierFinancialSummary = useMemo(() => {
    const activePurchases = supplierPurchaseHistory.filter(
      (purchase) => purchase.status !== "cancelled"
    );

    return activePurchases.reduce(
      (summary, purchase) => ({
        totalDebt: summary.totalDebt + purchase.total,
        goodsDebt: summary.goodsDebt + purchase.productTotal,
        transportDebt: summary.transportDebt + purchase.transportCost,
        paid: summary.paid + purchase.paidAmount,
        pending: summary.pending + purchase.pendingAmount,
        remaining: summary.remaining + purchase.remainingAmount,
        available: summary.available + purchase.availableAmount,
      }),
      {
        totalDebt: 0,
        goodsDebt: 0,
        transportDebt: 0,
        paid: 0,
        pending: 0,
        remaining: 0,
        available: 0,
      }
    );
  }, [supplierPurchaseHistory]);

  // ==================================================
  // OUVERTURE DES DÉTAILS D'UN ACHAT
  // ==================================================

  const openPurchaseDetails = (purchase: Purchase) => {
    setSelectedSupplier(null);
    setSelectedPurchase(purchase);
  };

  const closePurchaseDetails = () => {
    setSelectedPurchase(null);
  };

  // ==================================================
  // GESTION DES FOURNISSEURS
  // ==================================================

  const openAddModal = () => {
    if (!isAdmin) return;

    setError("");
    setEditingSupplier(null);
    setForm(emptyForm);
    setShowForm(true);
  };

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

    showNotification(
      "success",
      editingSupplier
        ? "Fournisseur modifié avec succès."
        : "Fournisseur ajouté avec succès."
    );
  };

  // ==================================================
  // SUPPRESSION FOURNISSEUR
  // ==================================================

  const deleteSupplier = async () => {
    if (!isAdmin || !deletingSupplier || savingDelete) return;

    setSavingDelete(true);

    const { error } = await supabase
      .from("suppliers")
      .delete()
      .eq("id", deletingSupplier.id);

    if (error) {
      console.error("Erreur suppression fournisseur :", error);

      showNotification(
        "error",
        "Impossible de supprimer ce fournisseur. Il possède peut-être déjà des achats enregistrés."
      );

      setSavingDelete(false);
      setDeletingSupplier(null);
      return;
    }

    if (selectedSupplier?.id === deletingSupplier.id) {
      setSelectedSupplier(null);
    }

    setDeletingSupplier(null);
    setSavingDelete(false);

    await loadSuppliers();

    showNotification("success", "Fournisseur supprimé.");
  };

  // ==================================================
  // CRÉATION D'UN ACHAT
  // ==================================================

  const openPurchaseModal = () => {
    if (!isAdmin) return;

    if (
      suppliers.filter((supplier) => supplier.status === "Actif")
        .length === 0
    ) {
      showNotification(
        "error",
        "Ajoutez d'abord un fournisseur actif."
      );
      return;
    }

    if (products.length === 0) {
      showNotification(
        "error",
        "Aucun produit actif disponible pour cet achat."
      );
      return;
    }

    setPurchaseForm(createEmptyPurchaseForm());
    setShowPurchaseForm(true);
  };

  const closePurchaseModal = () => {
    if (savingPurchase) return;

    setShowPurchaseForm(false);
    setPurchaseForm(createEmptyPurchaseForm());
  };

  const updatePurchaseItem = (
    index: number,
    field: keyof PurchaseFormItem,
    value: string
  ) => {
    setPurchaseForm((previous) => ({
      ...previous,
      items: previous.items.map((item, itemIndex) =>
        itemIndex === index
          ? { ...item, [field]: value }
          : item
      ),
    }));
  };

  const addPurchaseItem = () => {
    setPurchaseForm((previous) => ({
      ...previous,
      items: [...previous.items, createEmptyPurchaseItem()],
    }));
  };

  const removePurchaseItem = (index: number) => {
    setPurchaseForm((previous) => ({
      ...previous,
      items:
        previous.items.length > 1
          ? previous.items.filter(
              (_, itemIndex) => itemIndex !== index
            )
          : previous.items,
    }));
  };

  const purchaseFormProductTotal = purchaseForm.items.reduce(
    (sum, item) => {
      const quantity = Number(item.quantity);
      const unitCost = Number(item.unitCost);

      if (
        !Number.isFinite(quantity) ||
        !Number.isFinite(unitCost) ||
        quantity <= 0 ||
        unitCost < 0
      ) {
        return sum;
      }

      return sum + quantity * unitCost;
    },
    0
  );

  const purchaseFormTransportCost = Math.max(
    0,
    Number(purchaseForm.transportCost) || 0
  );

  const purchaseFormTotal =
    purchaseFormProductTotal + purchaseFormTransportCost;

 

const handleCreatePurchase = async (
  event: FormEvent<HTMLFormElement>
) => {
  event.preventDefault();

  if (!isAdmin || savingPurchase) return;

  const transportCost = Number(purchaseForm.transportCost);

  if (!purchaseForm.supplierId) {
    showNotification(
      "error",
      "Veuillez sélectionner un fournisseur."
    );
    return;
  }

  if (
    !Number.isFinite(transportCost) ||
    transportCost < 0
  ) {
    showNotification(
      "error",
      "Les frais de transport sont invalides."
    );
    return;
  }

  if (!purchaseForm.purchaseDate) {
    showNotification(
      "error",
      "Veuillez sélectionner la date de l'achat."
    );
    return;
  }

  const validItems = purchaseForm.items
    .filter((item) => {
      const quantity = Number(item.quantity);
      const unitCost = Number(item.unitCost);

      return (
        item.productId !== "" &&
        Number.isFinite(quantity) &&
        quantity > 0 &&
        Number.isFinite(unitCost) &&
        unitCost >= 0
      );
    })
    .map((item) => ({
      product_id: item.productId,
      quantity: Number(item.quantity),
      unit_cost: Number(item.unitCost),
    }));

  if (validItems.length === 0) {
    showNotification(
      "error",
      "Ajoutez au moins un produit avec une quantité et un coût valides."
    );
    return;
  }

  setSavingPurchase(true);

  try {
    const { error: purchaseError } = await supabase.rpc(
      "create_supplier_purchase",
      {
        p_supplier_id: purchaseForm.supplierId,
        p_items: validItems,
        p_purchase_date: purchaseForm.purchaseDate,
        p_notes: purchaseForm.notes.trim() || null,
        p_transport_cost: transportCost,
      }
    );

    if (purchaseError) {
      throw purchaseError;
    }

    await loadPurchases();

    setShowPurchaseForm(false);
    setPurchaseForm(createEmptyPurchaseForm());

    showNotification(
      "success",
      "Achat fournisseur enregistré avec succès."
    );
  } catch (err) {
    console.error("Erreur création achat :", err);

    showNotification(
      "error",
      err instanceof Error
        ? err.message
        : "Impossible d'enregistrer l'achat."
    );
  } finally {
    setSavingPurchase(false);
  }
};


  // ==================================================
  // RÉCEPTION D'UN ACHAT
  // ==================================================

  const openReceptionModal = (purchase: Purchase) => {
    if (!isAdmin) return;

    if (
      purchase.status !== "pending" &&
      purchase.status !== "partially_received"
    ) {
      return;
    }

    const quantities: Record<string, string> = {};

    purchase.items.forEach((item) => {
      quantities[item.id] = "";
    });

    setReceivedQuantities(quantities);
    setReceivingPurchase(purchase);
  };

  const closeReceptionModal = () => {
    if (savingReception) return;

    setReceivingPurchase(null);
    setReceivedQuantities({});
  };

  const handleReception = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (!isAdmin || savingReception || !receivingPurchase) return;

    const receivedItems = receivingPurchase.items
      .map((item) => ({
        purchase_item_id: item.id,
        quantity: Number(receivedQuantities[item.id] || 0),
      }))
      .filter((item) => item.quantity > 0);

    if (receivedItems.length === 0) {
      showNotification(
        "error",
        "Saisissez au moins une quantité à réceptionner."
      );
      return;
    }

    const invalidItem = receivingPurchase.items.some((item) => {
      const quantity = Number(receivedQuantities[item.id] || 0);

      return (
        !Number.isFinite(quantity) ||
        quantity < 0 ||
        quantity > item.remainingQuantity
      );
    });

    if (invalidItem) {
      showNotification(
        "error",
        "Une quantité saisie dépasse le reste à recevoir."
      );
      return;
    }

    setSavingReception(true);

    const { data, error } = await supabase.rpc(
      "receive_supplier_purchase",
      {
        p_purchase_id: receivingPurchase.id,
        p_items: receivedItems,
      }
    );

    if (error) {
      console.error("Erreur réception achat :", error);

      showNotification(
        "error",
        error.message || "Impossible d'enregistrer cette réception."
      );

      setSavingReception(false);
      return;
    }

    setSavingReception(false);
    setReceivingPurchase(null);
    setReceivedQuantities({});

    await loadPurchases();

    showNotification(
      "success",
      data?.message ||
        "Réception enregistrée. Le stock a été approvisionné."
    );
  };

  // ==================================================
  // RENDU
  // ==================================================

  return (
    <div className="fournisseurs">
      {/* EN-TÊTE */}

      <div className="fournisseurs-header">
        <div>
          <h2>Fournisseurs</h2>
          <p>
            Gérez vos fournisseurs, vos achats et vos approvisionnements.
          </p>
        </div>

        {isAdmin && (
          <div className="fournisseurs-header-actions">
            <button
              className="fournisseurs-add"
              type="button"
              onClick={openPurchaseModal}
            >
              <Package size={15} />
              Nouvel achat
            </button>

            <button
              className="fournisseurs-add"
              type="button"
              onClick={openAddModal}
            >
              <Plus size={15} />
              Ajouter un fournisseur
            </button>
          </div>
        )}
      </div>

      {/* NOTIFICATION */}

      {notification && (
        <div
          className={`fournisseurs-notification ${notification.type}`}
        >
          <span>{notification.message}</span>

          <button
            type="button"
            onClick={() => setNotification(null)}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* STATISTIQUES FOURNISSEURS */}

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

      {/* LISTE DES FOURNISSEURS */}

      <div className="fournisseurs-content">
        <div className="fournisseurs-section-header">
          <div>
            <h3>Liste des fournisseurs</h3>
            <p>
              Consultez et gérez vos partenaires commerciaux.
            </p>
          </div>
        </div>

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
                              onClick={() =>
                                setDeletingSupplier(supplier)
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

      {/* STATISTIQUES DES ACHATS */}

      <div className="fournisseurs-purchase-section">
        <div className="fournisseurs-section-header">
          <div>
            <h3>Approvisionnement et achats</h3>
            <p>
              Suivez les commandes fournisseurs et les réceptions de marchandises.
            </p>
          </div>

          {isAdmin && (
            <button
              type="button"
              className="fournisseurs-add"
              onClick={openPurchaseModal}
            >
              <Plus size={14} />
              Nouvel achat
            </button>
          )}
        </div>

        <div className="fournisseurs-cards fournisseurs-purchase-cards">
          <div className="fournisseurs-card">
            <div className="fournisseurs-card-icon">
              <ClipboardList size={17} />
            </div>
            <div>
              <span>Total des achats</span>
              <strong>{purchases.length}</strong>
            </div>
          </div>

          <div className="fournisseurs-card">
            <div className="fournisseurs-card-icon">
              <Package size={17} />
            </div>
            <div>
              <span>En attente</span>
              <strong>{pendingCount}</strong>
            </div>
          </div>

          <div className="fournisseurs-card">
            <div className="fournisseurs-card-icon">
              <RefreshCw size={17} />
            </div>
            <div>
              <span>Partiellement reçus</span>
              <strong>{partialCount}</strong>
            </div>
          </div>

          <div className="fournisseurs-card">
            <div className="fournisseurs-card-icon">
              <CircleCheck size={17} />
            </div>
            <div>
              <span>Réceptionnés</span>
              <strong>{receivedCount}</strong>
            </div>
          </div>
        </div>

        <div className="fournisseurs-purchase-total">
          <span>Valeur totale des achats enregistrés</span>
          <strong>{formatAmount(totalPurchaseAmount)}</strong>
        </div>

        {/* TABLEAU DES ACHATS */}

        <div className="fournisseurs-table-wrapper">
          <table className="fournisseurs-table">
            <thead>
              <tr>
                <th>RÉFÉRENCE</th>
                <th>FOURNISSEUR</th>
                <th>DATE</th>
                <th>PRODUITS</th>
                <th>MONTANT</th>
                <th>STATUT</th>
                <th>ACTIONS</th>
              </tr>
            </thead>

            <tbody>
              {loadingPurchases ? (
                <tr>
                  <td colSpan={7}>
                    <div className="fournisseurs-empty">
                      Chargement des achats...
                    </div>
                  </td>
                </tr>
              ) : purchases.length > 0 ? (
                purchases.map((purchase) => (
                  <tr key={purchase.id}>
                    <td>
                      <strong>{purchase.reference}</strong>
                    </td>

                    <td>{purchase.supplierName}</td>

                    <td>{formatDate(purchase.purchase_date)}</td>

                    <td>{purchase.items.length} produit(s)</td>

                    <td>
                      <strong>{formatAmount(purchase.total)}</strong>
                    </td>

                    <td>
                      <span
                        className={`fournisseurs-status ${getStatusClass(
                          purchase.status
                        )}`}
                      >
                        {getStatusLabel(purchase.status)}
                      </span>
                    </td>

                    <td>
                      <div className="fournisseurs-actions">
                        <button
                          type="button"
                          title="Voir les détails de cet achat"
                          onClick={() =>
                            openPurchaseDetails(purchase)
                          }
                        >
                          <Eye size={15} />
                        </button>

                        {isAdmin &&
                          (purchase.status === "pending" ||
                            purchase.status ===
                              "partially_received") && (
                            <button
                              type="button"
                              title="Réceptionner"
                              onClick={() =>
                                openReceptionModal(purchase)
                              }
                            >
                              <Package size={15} />
                            </button>
                          )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7}>
                    <div className="fournisseurs-empty">
                      <div className="fournisseurs-empty-icon">
                        <Package size={19} />
                      </div>

                      <strong>Aucun achat enregistré</strong>

                      <p>
                        Les achats réalisés auprès de tes fournisseurs apparaîtront ici.
                      </p>

                      {isAdmin && (
                        <button
                          type="button"
                          onClick={openPurchaseModal}
                        >
                          <Plus size={14} />
                          Créer un premier achat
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

      {/* FORMULAIRE FOURNISSEUR */}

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

      {/* MODALE DE CONFIRMATION DE SUPPRESSION */}

      {isAdmin && deletingSupplier && (
        <div
          className="fournisseurs-overlay"
          onClick={() => {
            if (!savingDelete) setDeletingSupplier(null);
          }}
        >
          <div
            className="fournisseurs-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="fournisseurs-modal-header">
              <div>
                <h3>Supprimer le fournisseur</h3>
                <p>Cette action nécessite une confirmation.</p>
              </div>

              <button
                type="button"
                className="close"
                onClick={() => setDeletingSupplier(null)}
                disabled={savingDelete}
              >
                <X size={17} />
              </button>
            </div>

            <div className="fournisseurs-form">
              <p>
                Voulez-vous vraiment supprimer le fournisseur{" "}
                <strong>{deletingSupplier.name}</strong> ?
              </p>

              <p>
                Si ce fournisseur possède déjà des achats enregistrés,
                la suppression pourra être refusée par la base de données.
              </p>
            </div>

            <div className="fournisseurs-modal-footer">
              <button
                type="button"
                className="cancel"
                onClick={() => setDeletingSupplier(null)}
                disabled={savingDelete}
              >
                Annuler
              </button>

              <button
                type="button"
                className="submit"
                onClick={() => void deleteSupplier()}
                disabled={savingDelete}
              >
                {savingDelete
                  ? "Suppression..."
                  : "Confirmer la suppression"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODALE DE CRÉATION D'ACHAT */}

      {isAdmin && showPurchaseForm && (
        <div
          className="fournisseurs-overlay"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closePurchaseModal();
            }
          }}
        >
          <div
            className="fournisseurs-modal fournisseurs-purchase-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="fournisseurs-modal-header">
              <div>
                <h3>Nouvel achat fournisseur</h3>
                <p>Enregistrez les marchandises commandées.</p>
              </div>

              <button
                type="button"
                className="close"
                onClick={closePurchaseModal}
                disabled={savingPurchase}
              >
                <X size={17} />
              </button>
            </div>

            <form onSubmit={handleCreatePurchase}>
              <div className="fournisseurs-form">
                <div className="fournisseurs-field">
                  <label>Fournisseur *</label>

                  <select
                    value={purchaseForm.supplierId}
                    onChange={(event) =>
                      setPurchaseForm({
                        ...purchaseForm,
                        supplierId: event.target.value,
                      })
                    }
                    required
                  >
                    <option value="">
                      Sélectionner un fournisseur
                    </option>

                    {suppliers
                      .filter(
                        (supplier) => supplier.status === "Actif"
                      )
                      .map((supplier) => (
                        <option
                          key={supplier.id}
                          value={supplier.id}
                        >
                          {supplier.name}
                        </option>
                      ))}
                  </select>
                </div>

                <div className="fournisseurs-field">
                  <label>Date de l'achat *</label>

                  <input
                    type="date"
                    value={purchaseForm.purchaseDate}
                    onChange={(event) =>
                      setPurchaseForm({
                        ...purchaseForm,
                        purchaseDate: event.target.value,
                      })
                    }
                    required
                  />
                </div>

                <div className="fournisseurs-field full">
                  <label>Frais de transport (Ar)</label>

                  <input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="0"
                    value={purchaseForm.transportCost}
                    onChange={(event) =>
                      setPurchaseForm({
                        ...purchaseForm,
                        transportCost: event.target.value,
                      })
                    }
                  />

                  <small>
                    Ces frais sont ajoutés à la dette fournisseur,
                    mais ne modifient pas le coût unitaire du stock.
                  </small>
                </div>

                <div className="fournisseurs-field full">
                  <label>Notes</label>

                  <textarea
                    rows={2}
                    placeholder="Informations complémentaires sur cet achat..."
                    value={purchaseForm.notes}
                    onChange={(event) =>
                      setPurchaseForm({
                        ...purchaseForm,
                        notes: event.target.value,
                      })
                    }
                  />
                </div>
              </div>

              <div className="fournisseurs-purchase-form-products">
                <div className="fournisseurs-subsection-header">
                  <div>
                    <Package size={16} />
                    <strong>Produits commandés</strong>
                  </div>

                  <button
                    type="button"
                    onClick={addPurchaseItem}
                  >
                    <Plus size={13} />
                    Ajouter un produit
                  </button>
                </div>

                {loadingProducts ? (
                  <p>Chargement des produits...</p>
                ) : (
                  purchaseForm.items.map((item, index) => {
                    const selectedProduct = products.find(
                      (product) => product.id === item.productId
                    );

                    const lineTotal =
                      Number(item.quantity) * Number(item.unitCost);

                    return (
                      <div
                        className="fournisseurs-purchase-form-item"
                        key={index}
                      >
                        <div className="fournisseurs-field full">
                          <label>Produit {index + 1} *</label>

                          <select
                            value={item.productId}
                            onChange={(event) =>
                              updatePurchaseItem(
                                index,
                                "productId",
                                event.target.value
                              )
                            }
                            required
                          >
                            <option value="">
                              Sélectionner un produit
                            </option>

                            {products.map((product) => (
                              <option
                                key={product.id}
                                value={product.id}
                                disabled={purchaseForm.items.some(
                                  (otherItem, otherIndex) =>
                                    otherIndex !== index &&
                                    otherItem.productId === product.id
                                )}
                              >
                                {product.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="fournisseurs-form-inline">
                          <div className="fournisseurs-field">
                            <label>Quantité *</label>

                            <input
                              type="number"
                              min="0.001"
                              step="any"
                              placeholder="0"
                              value={item.quantity}
                              onChange={(event) =>
                                updatePurchaseItem(
                                  index,
                                  "quantity",
                                  event.target.value
                                )
                              }
                              required
                            />
                          </div>

                          <div className="fournisseurs-field">
                            <label>Coût unitaire (Ar) *</label>

                            <input
                              type="number"
                              min="0"
                              step="any"
                              placeholder="0"
                              value={item.unitCost}
                              onChange={(event) =>
                                updatePurchaseItem(
                                  index,
                                  "unitCost",
                                  event.target.value
                                )
                              }
                              required
                            />
                          </div>

                          <div className="fournisseurs-field">
                            <label>Total ligne</label>

                            <strong className="fournisseurs-line-total">
                              {formatAmount(
                                Number.isFinite(lineTotal)
                                  ? lineTotal
                                  : 0
                              )}
                            </strong>
                          </div>
                        </div>

                        <div className="fournisseurs-purchase-item-footer">
                          <span>
                            {selectedProduct
                              ? `Unité : ${selectedProduct.unit}`
                              : "Sélectionnez un produit"}
                          </span>

                          {purchaseForm.items.length > 1 && (
                            <button
                              type="button"
                              className="delete"
                              onClick={() => removePurchaseItem(index)}
                            >
                              <Trash2 size={13} />
                              Retirer
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="fournisseurs-purchase-total">
                <div>
                  <span>Total des produits</span>
                  <strong>
                    {formatAmount(purchaseFormProductTotal)}
                  </strong>
                </div>

                <div>
                  <span>Frais de transport</span>
                  <strong>
                    {formatAmount(purchaseFormTransportCost)}
                  </strong>
                </div>

                <div>
                  <span>Montant total de l'achat</span>
                  <strong>{formatAmount(purchaseFormTotal)}</strong>
                </div>
              </div>

              <p className="fournisseurs-purchase-info">
                <Package size={14} />
                L'enregistrement de cet achat ne modifie pas le stock.
                Les marchandises seront ajoutées uniquement après leur réception.
              </p>

              <div className="fournisseurs-modal-footer">
                <button
                  type="button"
                  className="cancel"
                  onClick={closePurchaseModal}
                  disabled={savingPurchase}
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  className="submit"
                  disabled={savingPurchase || loadingProducts}
                >
                  {savingPurchase
                    ? "Enregistrement..."
                    : "Enregistrer l'achat"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODALE DE RÉCEPTION */}

      {isAdmin && receivingPurchase && (
        <div
          className="fournisseurs-overlay"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closeReceptionModal();
            }
          }}
        >
          <div
            className="fournisseurs-modal fournisseurs-reception-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="fournisseurs-modal-header">
              <div>
                <h3>Réceptionner les marchandises</h3>
                <p>
                  Achat {receivingPurchase.reference} —{" "}
                  {receivingPurchase.supplierName}
                </p>
              </div>

              <button
                type="button"
                className="close"
                onClick={closeReceptionModal}
                disabled={savingReception}
              >
                <X size={17} />
              </button>
            </div>

            <form onSubmit={handleReception}>
              <div className="fournisseurs-reception-info">
                <div>
                  <span>Date de l'achat</span>
                  <strong>
                    {formatDate(receivingPurchase.purchase_date)}
                  </strong>
                </div>

                <div>
                  <span>Montant total</span>
                  <strong>
                    {formatAmount(receivingPurchase.total)}
                  </strong>
                </div>
              </div>

              <div className="fournisseurs-reception-list">
                {receivingPurchase.items.map((item) => (
                  <div
                    className="fournisseurs-reception-item"
                    key={item.id}
                  >
                    <div className="fournisseurs-reception-product">
                      <strong>{item.productName}</strong>
                      <span>
                        {item.quantity} {item.unit} commandé(s)
                      </span>
                    </div>

                    <div className="fournisseurs-reception-progress">
                      <div>
                        <span>Déjà reçu</span>
                        <strong>
                          {item.receivedQuantity} / {item.quantity}{" "}
                          {item.unit}
                        </strong>
                      </div>

                      <div>
                        <span>Reste à recevoir</span>
                        <strong>
                          {item.remainingQuantity} {item.unit}
                        </strong>
                      </div>
                    </div>

                    {item.remainingQuantity > 0 ? (
                      <div className="fournisseurs-field">
                        <label>
                          Quantité reçue maintenant ({item.unit})
                        </label>

                        <input
                          type="number"
                          min="0"
                          max={item.remainingQuantity}
                          step="any"
                          placeholder="0"
                          value={receivedQuantities[item.id] ?? ""}
                          onChange={(event) =>
                            setReceivedQuantities((previous) => ({
                              ...previous,
                              [item.id]: event.target.value,
                            }))
                          }
                        />
                      </div>
                    ) : (
                      <span className="fournisseurs-received-label">
                        <Check size={13} />
                        Quantité entièrement réceptionnée
                      </span>
                    )}
                  </div>
                ))}
              </div>

              <p className="fournisseurs-purchase-info">
                <Package size={14} />
                Seules les quantités saisies seront ajoutées au stock.
                Les quantités non reçues resteront en attente.
              </p>

              <div className="fournisseurs-modal-footer">
                <button
                  type="button"
                  className="cancel"
                  onClick={closeReceptionModal}
                  disabled={savingReception}
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  className="submit"
                  disabled={savingReception}
                >
                  {savingReception
                    ? "Enregistrement..."
                    : "Valider la réception"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DÉTAILS FOURNISSEUR ET HISTORIQUE */}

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
                  <span>
                    {selectedSupplier.phone ||
                      "Téléphone non renseigné"}
                  </span>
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
                    {selectedSupplier.email ||
                      "E-mail non renseigné"}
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

              {/* SITUATION FINANCIÈRE GLOBALE */}

              <div className="fournisseurs-financial">
                <div className="fournisseurs-financial-header">
                  <div>
                    <h4>Situation financière</h4>
                    <p>
                      Synthèse de tous les achats et paiements de ce fournisseur,
                      transport compris.
                    </p>
                  </div>
                </div>

                <div className="fournisseurs-financial-grid">
                  <div className="fournisseurs-financial-card">
                    <span>Dette totale</span>
                    <strong>
                      {formatAmount(
                        supplierFinancialSummary.totalDebt
                      )}
                    </strong>
                  </div>

                  <div className="fournisseurs-financial-card">
                    <span>Dette des produits</span>
                    <strong>{formatAmount(supplierFinancialSummary.goodsDebt)}</strong>
                  </div>

                  <div className="fournisseurs-financial-card">
                    <span>Dette du transport</span>
                    <strong>{formatAmount(supplierFinancialSummary.transportDebt)}</strong>
                  </div>

                  <div className="fournisseurs-financial-card paid">
                    <span>Total payé</span>
                    <strong>
                      {formatAmount(supplierFinancialSummary.paid)}
                    </strong>
                  </div>

                  <div className="fournisseurs-financial-card pending">
                    <span>Paiements en attente</span>
                    <strong>
                      {formatAmount(
                        supplierFinancialSummary.pending
                      )}
                    </strong>
                  </div>

                  <div className="fournisseurs-financial-card remaining">
                    <span>Reste à payer</span>
                    <strong>
                      {formatAmount(
                        supplierFinancialSummary.remaining
                      )}
                    </strong>
                  </div>

                  <div className="fournisseurs-financial-card available">
                    <span>Disponible pour un nouveau paiement</span>
                    <strong>
                      {formatAmount(
                        supplierFinancialSummary.available
                      )}
                    </strong>
                  </div>
                </div>
              </div>

              {/* HISTORIQUE DES ACHATS : VUE RÉSUMÉE */}

              <div className="fournisseurs-purchase-history">
                <div>
                  <Package size={16} />
                  <strong>Historique des achats</strong>
                </div>

                {supplierPurchaseHistory.length === 0 ? (
                  <p>
                    Aucun achat enregistré pour ce fournisseur.
                  </p>
                ) : (
                  <div className="fournisseurs-purchase-list">
                    {supplierPurchaseHistory.map((purchase) => (
                      <div
                        className="fournisseurs-purchase-item"
                        key={purchase.id}
                      >
                        <div>
                          <strong>{purchase.reference}</strong>
                          <span>
                            {formatDate(purchase.purchase_date)}
                          </span>
                        </div>

                        <div>
                          <strong>{formatAmount(purchase.total)}</strong>

                          <span
                            className={`fournisseurs-status ${getStatusClass(
                              purchase.status
                            )}`}
                          >
                            {getStatusLabel(purchase.status)}
                          </span>
                        </div>

                        <div className="fournisseurs-purchase-products">
                          {purchase.items.map((item) => (
                            <p key={item.id}>
                              {item.productName} — {item.quantity}{" "}
                              {item.unit} commandé(s),{" "}
                              {item.receivedQuantity} reçu(s),{" "}
                              {item.remainingQuantity} restant(s)
                            </p>
                          ))}
                        </div>

                        <div className="fournisseurs-purchase-financial">
                          <div>
                            <span>Total de l'achat</span>
                            <strong>
                              {formatAmount(purchase.total)}
                            </strong>
                          </div>

                          <div>
                            <span>Déjà payé</span>
                            <strong className="paid">
                              {formatAmount(purchase.paidAmount)}
                            </strong>
                          </div>

                          <div>
                            <span>Reste à payer</span>
                            <strong className="remaining">
                              {formatAmount(purchase.remainingAmount)}
                            </strong>
                          </div>
                        </div>

                        <button
                          type="button"
                          className="fournisseurs-add"
                          onClick={() =>
                            openPurchaseDetails(purchase)
                          }
                        >
                          <Eye size={14} />
                          Voir le détail de cet achat
                        </button>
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

      {/* DÉTAIL INDIVIDUEL D'UN ACHAT */}

      {selectedPurchase && (
        <div
          className="fournisseurs-overlay"
          onClick={closePurchaseDetails}
        >
          <div
            className="fournisseurs-modal fournisseurs-detail-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="fournisseurs-modal-header">
              <div>
                <h3>Détail de l'achat</h3>
                <p>
                  Référence : {selectedPurchase.reference}
                </p>
              </div>

              <button
                type="button"
                className="close"
                onClick={closePurchaseDetails}
              >
                <X size={17} />
              </button>
            </div>

            <div className="fournisseurs-detail">
              {/* INFORMATIONS GÉNÉRALES */}

              <div className="fournisseurs-detail-title">
                <div className="fournisseurs-detail-avatar">
                  <Package size={15} />
                </div>

                <div>
                  <strong>{selectedPurchase.reference}</strong>

                  <span
                    className={`fournisseurs-status ${getStatusClass(
                      selectedPurchase.status
                    )}`}
                  >
                    {getStatusLabel(selectedPurchase.status)}
                  </span>
                </div>
              </div>

              <div className="fournisseurs-reception-info">
                <div>
                  <span>Fournisseur</span>
                  <strong>{selectedPurchase.supplierName}</strong>
                </div>

                <div>
                  <span>Date de l'achat</span>
                  <strong>
                    {formatDate(selectedPurchase.purchase_date)}
                  </strong>
                </div>

                <div>
                  <span>Date de réception</span>
                  <strong>
                    {selectedPurchase.received_at
                      ? new Date(
                          selectedPurchase.received_at
                        ).toLocaleDateString("fr-FR")
                      : "Pas encore réceptionné"}
                  </strong>
                </div>

                <div>
                  <span>Nombre de produits</span>
                  <strong>
                    {selectedPurchase.items.length} produit(s)
                  </strong>
                </div>
              </div>

              {/* PRODUITS DE CET ACHAT */}

              <div className="fournisseurs-purchase-history">
                <div>
                  <Package size={16} />
                  <strong>Produits de cet achat</strong>
                </div>

                <div className="fournisseurs-purchase-list">
                  {selectedPurchase.items.map((item) => (
                    <div
                      className="fournisseurs-purchase-item"
                      key={item.id}
                    >
                      <div>
                        <strong>{item.productName}</strong>
                        <span>
                          {item.quantity} {item.unit} commandé(s)
                        </span>
                      </div>

                      <div className="fournisseurs-purchase-products">
                        <p>
                          Quantité commandée : {item.quantity}{" "}
                          {item.unit}
                        </p>

                        <p>
                          Quantité réceptionnée :{" "}
                          {item.receivedQuantity} {item.unit}
                        </p>

                        <p>
                          Reste à recevoir : {item.remainingQuantity}{" "}
                          {item.unit}
                        </p>

                        <p>
                          Coût unitaire : {formatAmount(item.unitCost)}
                        </p>

                        <p>
                          Total de la ligne : {formatAmount(item.totalCost)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* SITUATION FINANCIÈRE DE CET ACHAT UNIQUEMENT */}

              <div className="fournisseurs-financial">
                <div className="fournisseurs-financial-header">
                  <div>
                    <h4>Situation financière de cet achat</h4>
                    <p>
                      Ces montants concernent uniquement la référence{" "}
                      {selectedPurchase.reference}.
                    </p>
                  </div>
                </div>

                <div className="fournisseurs-financial-grid">
                  <div className="fournisseurs-financial-card">
                    <span>Montant des produits</span>
                    <strong>
                      {formatAmount(selectedPurchase.productTotal)}
                    </strong>
                  </div>

                  <div className="fournisseurs-financial-card">
                    <span>Frais de transport</span>
                    <strong>
                      {formatAmount(selectedPurchase.transportCost)}
                    </strong>
                  </div>

                  <div className="fournisseurs-financial-card">
                    <span>Montant total de l'achat</span>
                    <strong>
                      {formatAmount(selectedPurchase.total)}
                    </strong>
                  </div>

                  <div className="fournisseurs-financial-card">
                    <span>Reste produits</span>
                    <strong>{formatAmount(selectedPurchase.goodsRemaining)}</strong>
                  </div>

                  <div className="fournisseurs-financial-card">
                    <span>Reste transport</span>
                    <strong>{formatAmount(selectedPurchase.transportRemaining)}</strong>
                  </div>

                  <div className="fournisseurs-financial-card paid">
                    <span>Déjà payé</span>
                    <strong>
                      {formatAmount(selectedPurchase.paidAmount)}
                    </strong>
                  </div>

                  <div className="fournisseurs-financial-card pending">
                    <span>Paiements en attente</span>
                    <strong>
                      {formatAmount(selectedPurchase.pendingAmount)}
                    </strong>
                  </div>

                  <div className="fournisseurs-financial-card remaining">
                    <span>Reste à payer</span>
                    <strong>
                      {formatAmount(selectedPurchase.remainingAmount)}
                    </strong>
                  </div>

                  <div className="fournisseurs-financial-card available">
                    <span>Disponible pour paiement</span>
                    <strong>
                      {formatAmount(selectedPurchase.availableAmount)}
                    </strong>
                  </div>
                </div>
              </div>

              {/* PAIEMENTS DE CET ACHAT UNIQUEMENT */}

              <div className="fournisseurs-payment-history">
                <div className="fournisseurs-payment-history-title">
                  <strong>Historique des paiements</strong>

                  <span>
                    {selectedPurchase.payments.length} paiement(s)
                  </span>
                </div>

                {selectedPurchase.payments.length === 0 ? (
                  <p className="fournisseurs-no-payment">
                    Aucun paiement enregistré pour cet achat.
                  </p>
                ) : (
                  selectedPurchase.payments.map((payment) => (
                    <div
                      className="fournisseurs-payment-row"
                      key={payment.id}
                    >
                      <div>
                        <strong>
                          {formatAmount(payment.amount)}
                        </strong>

                        <span>
                          {new Date(
                            payment.transactionDate
                          ).toLocaleString("fr-FR", {
                            day: "2-digit",
                            month: "2-digit",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>

                        <span>
                          Affectation : {payment.allocationType === "legacy" ? "Ancien paiement (ventilation historique)" : payment.allocationType === "transport" ? "Transport" : "Produits"}
                        </span>

                        <span>
                          Mode : {payment.paymentMethod}
                        </span>

                        {payment.notes && (
                          <p>{payment.notes}</p>
                        )}
                      </div>

                      <span
                        className={`fournisseurs-payment-status ${payment.status}`}
                      >
                        {payment.status === "confirmed"
                          ? "Confirmé"
                          : "En attente"}
                      </span>
                    </div>
                  ))
                )}
              </div>

              {/* NOTES DE CET ACHAT */}

              {selectedPurchase.notes && (
                <div className="fournisseurs-detail-notes">
                  <strong>Notes de cet achat</strong>
                  <p>{selectedPurchase.notes}</p>
                </div>
              )}
            </div>

            <div className="fournisseurs-modal-footer">
              <button
                type="button"
                className="cancel"
                onClick={closePurchaseDetails}
              >
                Fermer
              </button>

              {isAdmin &&
                (selectedPurchase.status === "pending" ||
                  selectedPurchase.status ===
                    "partially_received") && (
                  <button
                    type="button"
                    className="submit"
                    onClick={() => {
                      const purchase = selectedPurchase;

                      setSelectedPurchase(null);
                      openReceptionModal(purchase);
                    }}
                  >
                    <Package size={13} />
                    Réceptionner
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
