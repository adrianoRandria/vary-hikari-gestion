
import { useEffect, useState } from "react";
import {
  Search,
  ShoppingBag,
  Clock,
  CheckCircle,
  XCircle,
  X,
  Package,
  Info,
  Plus,
  Trash2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import { useAuth } from "../../contexts/AuthContext";
import { supabase } from "../../lib/supabase";
import "./Commandes.scss";

type OrderStatus = "pending" | "confirmed" | "cancelled";
type PaymentReceiver = "company" | "accountant";

type Customer = {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  status?: string;
};

type Product = {
  id: string;
  name: string;
  unit: string;
  selling_price: number;
};

type OrderProduct = {
  name: string;
  quantity: number;
  unit: string;
  price: number;
};

type Order = {
  id: string;
  reference: string;
  client: string;
  phone: string;
  address: string;
  date: string;
  products: OrderProduct[];
  delivery: number;
  paymentReceiver: PaymentReceiver;
  status: OrderStatus;
  paymentStatus: string;
};

type NewOrderProduct = {
  productId: string;
  quantity: number;
};

const statusLabels: Record<OrderStatus, string> = {
  pending: "En attente",
  confirmed: "Confirmée",
  cancelled: "Annulée",
};

function formatPrice(price: number) {
  return new Intl.NumberFormat("fr-FR").format(price) + " Ar";
}

function getProductsTotal(products: OrderProduct[]) {
  return products.reduce(
    (total, product) => total + product.quantity * product.price,
    0
  );
}

function formatDate(date: string) {
  return new Date(date).toLocaleDateString("fr-FR");
}


function getTodayLocalDate() {
  const today = new Date();

  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

// Date locale au format attendu par un input type="date".
function getLocalDateValue(date: string) {
  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) return "";

  const year = parsedDate.getFullYear();
  const month = String(parsedDate.getMonth() + 1).padStart(2, "0");
  const day = String(parsedDate.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

type NotificationType = "success" | "error" | "info";

type Notification = {
  type: NotificationType;
  message: string;
};

function Commandes() {
  const [notification, setNotification] = useState<Notification | null>(null);

const showNotification = (
  type: NotificationType,
  message: string
) => {
  setNotification({ type, message });
};
  const [orderDate, setOrderDate] = useState(getTodayLocalDate());
  const { isAdmin } = useAuth();

  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("Toutes");
  const [selectedDate, setSelectedDate] = useState("");

  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [showNewOrder, setShowNewOrder] = useState(false);

  // Formulaire nouvelle commande
  const [currentStep, setCurrentStep] = useState(1);
  const [customerId, setCustomerId] = useState("");
  const [customerSearch, setCustomerSearch] = useState("");
  const [delivery, setDelivery] = useState("0");
  const [paymentReceiver, setPaymentReceiver] =
    useState<PaymentReceiver>("company");

  const [newProducts, setNewProducts] = useState<NewOrderProduct[]>([
    { productId: "", quantity: 1 },
  ]);

  useEffect(() => {
    loadData();
  }, []);

  // Chargement des données
  const loadData = async () => {
    setLoading(true);
    setError("");

    try {
      const [
        { data: orderData, error: orderError },
        { data: customerData, error: customerError },
        { data: productData, error: productError },
      ] = await Promise.all([
        supabase
          .from("orders")
          .select(
            "id, reference, customer_id, order_date, status, payment_status, payment_receiver, product_total, delivery_fee, total_amount"
          )
          .order("order_date", { ascending: false }),

        // Charger tous les clients pour conserver l'historique.
        supabase
          .from("customers")
          .select("id, name, phone, address, status")
          .order("name"),

        supabase
          .from("products")
          .select("id, name, unit, selling_price")
          .eq("is_active", true)
          .order("name"),
      ]);

      if (orderError) throw orderError;
      if (customerError) throw customerError;
      if (productError) throw productError;

      const loadedCustomers = (customerData || []) as Customer[];
      const loadedProducts = (productData || []) as Product[];

      setCustomers(loadedCustomers);
      setProducts(loadedProducts);

      const orderIds = (orderData || []).map((order) => order.id);

      let itemsData: any[] = [];

      if (orderIds.length > 0) {
        const { data, error: itemsError } = await supabase
          .from("order_items")
          .select(
            "id, order_id, product_id, quantity, unit_price, products(name, unit)"
          )
          .in("order_id", orderIds);

        if (itemsError) throw itemsError;

        itemsData = data || [];
      }

      const mappedOrders: Order[] = (orderData || []).map((order) => {
        const customer = loadedCustomers.find(
          (item) => item.id === order.customer_id
        );

        const orderItems = itemsData
          .filter((item) => item.order_id === order.id)
          .map((item) => {
            const product = item.products;

            return {
              name: product?.name || "Produit inconnu",
              quantity: Number(item.quantity),
              unit: product?.unit || "kg",
              price: Number(item.unit_price),
            };
          });

        return {
          id: order.id,
          reference: order.reference,
          client: customer?.name || "Client inconnu",
          phone: customer?.phone || "",
          address: customer?.address || "",
          date: order.order_date,
          products: orderItems,
          delivery: Number(order.delivery_fee),
          paymentReceiver:
            order.payment_receiver === "accountant"
              ? "accountant"
              : "company",
          status: order.status as OrderStatus,
          paymentStatus: order.payment_status,
        };
      });

      setOrders(mappedOrders);
    } catch (err) {
      console.error("Erreur chargement commandes :", err);
      setError("Impossible de charger les commandes.");
    } finally {
      setLoading(false);
    }
  };

  // Réinitialisation du formulaire
 const resetNewOrder = () => {
  setCustomerId("");
  setCustomerSearch("");
  setDelivery("0");
  setPaymentReceiver("company");
  setNewProducts([{ productId: "", quantity: 1 }]);
  setCurrentStep(1);
  setOrderDate(getTodayLocalDate());
};

  const closeNewOrder = () => {
    if (saving) return;

    resetNewOrder();
    setShowNewOrder(false);
  };

  // Produits du formulaire avec les données réelles
  const getNewOrderProducts = () => {
    return newProducts
      .filter((item) => item.productId !== "")
      .map((item) => {
        const product = products.find(
          (product) => product.id === item.productId
        );

        if (!product) return null;

        return {
          id: product.id,
          name: product.name,
          quantity: item.quantity,
          unit: product.unit,
          price: Number(product.selling_price),
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  };

  const newOrderProducts = getNewOrderProducts();

  const newProductsTotal = newOrderProducts.reduce(
    (total, item) => total + item.quantity * item.price,
    0
  );

  const deliveryAmount = Math.max(0, Number(delivery) || 0);
  const customerTotal = newProductsTotal + deliveryAmount;

  const selectedCustomer = customers.find(
    (customer) => customer.id === customerId
  );

  const activeCustomers = customers.filter(
    (customer) => customer.status === "active"
  );
  const customerSuggestions = activeCustomers
  .filter((customer) =>
    customer.name
      .toLowerCase()
      .includes(customerSearch.toLowerCase().trim())
  )
  .slice(0, 8);

  // Validation des étapes
  const isClientStepValid = Boolean(
    selectedCustomer && selectedCustomer.status === "active"
  );

  const isProductsStepValid =
    newProducts.length > 0 &&
    newProducts.every(
      (item) =>
        item.productId !== "" &&
        products.some((product) => product.id === item.productId) &&
        Number.isFinite(item.quantity) &&
        item.quantity > 0
    );

  const isPaymentStepValid =
    orderDate !== "" &&
    delivery.trim() !== "" &&
    Number.isFinite(Number(delivery)) &&
    Number(delivery) >= 0;

  const isOrderValid =
    isClientStepValid &&
    isProductsStepValid &&
    isPaymentStepValid;

  const handleNextStep = () => {
    if (saving) return;

    if (currentStep === 1 && !isClientStepValid) return;
    if (currentStep === 2 && !isProductsStepValid) return;
    if (currentStep === 3 && !isPaymentStepValid) return;

    setCurrentStep((step) => Math.min(step + 1, 4));
  };

  const handlePreviousStep = () => {
    if (saving) return;

    setCurrentStep((step) => Math.max(step - 1, 1));
  };

  // Gestion des articles
  const updateNewProduct = (
    index: number,
    field: keyof NewOrderProduct,
    value: string | number
  ) => {
    setNewProducts((current) =>
      current.map((item, i) =>
        i === index ? { ...item, [field]: value } : item
      )
    );
  };

  const addProduct = () => {
    setNewProducts((current) => [
      ...current,
      { productId: "", quantity: 1 },
    ]);
  };

  const removeProduct = (index: number) => {
    setNewProducts((current) =>
      current.length === 1
        ? current
        : current.filter((_, i) => i !== index)
    );
  };

  // Création explicite de commande dans Supabase
    // Création explicite de commande dans Supabase
  const handleCreateOrder = async () => {
    if (
      !isAdmin ||
      currentStep !== 4 ||
      !isOrderValid ||
      saving ||
      !showNewOrder
    ) {
      return;
    }

    setSaving(true);
    setError("");

    try {
      // Préparer les produits au format attendu par la fonction SQL.
      const items = newOrderProducts.map((item) => ({
        product_id: item.id,
        quantity: item.quantity,
      }));

      // Conversion de la date locale en date ISO.
      const selectedDate = new Date(
        `${orderDate}T12:00:00`
      ).toISOString();

      const { data, error: createError } = await supabase.rpc(
        "create_customer_order",
        {
          p_customer_id: customerId,
          p_items: items,
          p_delivery_fee: deliveryAmount,
          p_payment_receiver: paymentReceiver,
          p_notes: null,
          p_order_date: selectedDate,
        }
      );

      if (createError) throw createError;

      if (!data || (Array.isArray(data) && data.length === 0)) {
        throw new Error(
          "La commande n'a pas été retournée par Supabase."
        );
      }

      resetNewOrder();
      setShowNewOrder(false);

      await loadData();

      showNotification(
        "success",
        "La commande a été créée avec succès."
      );
    } catch (err) {
      console.error("Erreur création commande :", err);

      showNotification(
        "error",
        err instanceof Error
          ? err.message
          : "Impossible de créer la commande."
      );
    } finally {
      setSaving(false);
    }
  };

  // Modification sécurisée du statut
   // Confirmation ou annulation sécurisée d'une commande
  const handleStatusChange = async (
    order: Order,
    newStatus: OrderStatus
  ) => {
    if (!isAdmin || saving || order.status !== "pending") return;

    if (newStatus === "pending") return;

    setSaving(true);

    try {
      if (newStatus === "confirmed") {
        const { error } = await supabase.rpc(
          "confirm_customer_order",
          {
            p_order_id: order.id,
          }
        );

        if (error) throw error;
      } else if (newStatus === "cancelled") {
        const { error } = await supabase.rpc(
          "cancel_customer_order",
          {
            p_order_id: order.id,
          }
        );

        if (error) throw error;
      }

      setSelectedOrder({
        ...order,
        status: newStatus,
      });

      await loadData();

      showNotification(
        "success",
        newStatus === "confirmed"
          ? "Commande confirmée avec succès."
          : "Commande annulée avec succès."
      );
    } catch (err) {
      console.error("Erreur modification statut :", err);

      showNotification(
        "error",
        err instanceof Error
          ? err.message
          : "Impossible de modifier le statut."
      );
    } finally {
      setSaving(false);
    }
  };

  // Recherche, filtre par statut et filtre par date
  const filteredOrders = orders.filter((order) => {
    const searchValue = search.toLowerCase();

    const matchesSearch =
      order.reference.toLowerCase().includes(searchValue) ||
      order.client.toLowerCase().includes(searchValue);

    const matchesFilter =
      filter === "Toutes" ||
      statusLabels[order.status] === filter;

    const matchesDate =
      selectedDate === "" ||
      getLocalDateValue(order.date) === selectedDate;

    return matchesSearch && matchesFilter && matchesDate;
  });

  const pendingOrders = orders.filter(
    (order) => order.status === "pending"
  ).length;

const completedOrders = orders.filter(
  (order) => order.status === "confirmed"
).length;

  const cancelledOrders = orders.filter(
    (order) => order.status === "cancelled"
  ).length;

  return (
    <div className="commandes">
      {notification && (
        <div
          className={`commandes-notification ${notification.type}`}
          role="alert"
        >
          <div className="commandes-notification-content">
            {notification.type === "success" ? (
              <CheckCircle size={17} />
            ) : notification.type === "error" ? (
              <XCircle size={17} />
            ) : (
              <Info size={17} />
            )}

            <span>{notification.message}</span>
          </div>

          <button
            type="button"
            onClick={() => setNotification(null)}
            aria-label="Fermer la notification"
          >
            <X size={15} />
          </button>
        </div>
      )}
      <div className="commandes-header">
        <div>
          <h2>Commandes</h2>
          <p>Consultez et gérez les commandes de vos clients.</p>
        </div>

        {isAdmin && (
          <button
            type="button"
            className="commandes-add"
            onClick={() => setShowNewOrder(true)}
          >
            <ShoppingBag size={14} />
            Nouvelle commande
          </button>
        )}
      </div>

      <div className="commandes-cards">
        <div className="commandes-card">
          <div className="commandes-card-icon">
            <ShoppingBag size={15} />
          </div>
          <div>
            <span>Total des commandes</span>
            <strong>{orders.length}</strong>
          </div>
        </div>

        <div className="commandes-card">
          <div className="commandes-card-icon pending">
            <Clock size={15} />
          </div>
          <div>
            <span>En attente</span>
            <strong>{pendingOrders}</strong>
          </div>
        </div>

        <div className="commandes-card">
          <div className="commandes-card-icon completed">
            <CheckCircle size={15} />
          </div>
          <div>
            <span>Terminées</span>
            <strong>{completedOrders}</strong>
          </div>
        </div>

        <div className="commandes-card">
          <div className="commandes-card-icon cancelled">
            <XCircle size={15} />
          </div>
          <div>
            <span>Annulées</span>
            <strong>{cancelledOrders}</strong>
          </div>
        </div>
      </div>

      <div className="commandes-content">
        <div className="commandes-toolbar">
          <div className="commandes-search">
            <Search size={14} />
            <input
              type="text"
              placeholder="Rechercher une commande ou un client..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <input
            type="date"
            className="commandes-date-filter"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            title="Filtrer par date"
          />

         <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="Toutes">Toutes les commandes</option>
          <option value="En attente">En attente</option>
          <option value="Confirmée">Confirmées</option>
          <option value="Annulée">Annulées</option>
        </select>
        </div>

        <div className="commandes-table-container">
          <table className="commandes-table">
            <thead>
              <tr>
                <th>Référence</th>
                <th>Client</th>
                <th>Date</th>
                <th>Produits</th>
                <th>Montant produits</th>
                <th>Livraison</th>
                <th>Statut</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="commandes-empty">
                    Chargement des commandes...
                  </td>
                </tr>
              ) : filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="commandes-empty">
                    {error || "Aucune commande trouvée."}
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => (
                  <tr key={order.id}>
                    <td className="commandes-reference">
                      {order.reference}
                    </td>

                    <td>{order.client}</td>
                    <td>{formatDate(order.date)}</td>
                    <td>{order.products.length} produit(s)</td>

                    <td className="commandes-price">
                      {formatPrice(getProductsTotal(order.products))}
                    </td>

                    <td>{formatPrice(order.delivery)}</td>

                    <td>
                      <span
                        className={`commandes-status ${
                          statusLabels[order.status]
                            .toLowerCase()
                            .replaceAll(" ", "-")
                        }`}
                      >
                        {statusLabels[order.status]}
                      </span>
                    </td>

                    <td>
                      <button
                        type="button"
                        className="commandes-view"
                        title="Voir les détails"
                        onClick={() => setSelectedOrder(order)}
                      >
                        <Info size={15} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Détails de la commande */}
      {selectedOrder && (
        <div
          className="commandes-overlay"
          onClick={() => !saving && setSelectedOrder(null)}
        >
          <div
            className="commandes-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="commandes-modal-header">
              <div>
                <h3>Détails de la commande</h3>
                <span>{selectedOrder.reference}</span>
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={() => setSelectedOrder(null)}
              >
                <X size={17} />
              </button>
            </div>

            <div className="commandes-modal-body">
              <div className="commandes-detail-info">
                <div>
                  <span>Client</span>
                  <strong>{selectedOrder.client}</strong>
                </div>

                <div>
                  <span>Date de commande</span>
                  <strong>{formatDate(selectedOrder.date)}</strong>
                </div>

               <div>
                <span>Statut de la commande</span>

                <select
                  className="commandes-status-select"
                  value={selectedOrder.status}
                  disabled={
                    !isAdmin ||
                    saving ||
                    selectedOrder.status !== "pending"
                  }
                  onChange={(e) =>
                    handleStatusChange(
                      selectedOrder,
                      e.target.value as OrderStatus
                    )
                  }
                >
                  <option value="pending">En attente</option>
                  <option value="confirmed">Confirmée</option>
                  <option value="cancelled">Annulée</option>
                </select>
              </div>
              </div>

              {selectedOrder.phone && (
                <p className="commandes-extra-info">
                  Téléphone : {selectedOrder.phone}
                </p>
              )}

              {selectedOrder.address && (
                <p className="commandes-extra-info">
                  Adresse : {selectedOrder.address}
                </p>
              )}

              <div className="commandes-products">
                <h4>
                  <Package size={15} />
                  Produits commandés
                </h4>

                <div className="commandes-products-list">
                  {selectedOrder.products.map((product, index) => (
                    <div
                      className="commandes-product"
                      key={`${product.name}-${index}`}
                    >
                      <div className="commandes-product-info">
                        <strong>{product.name}</strong>
                        <span>
                          {product.quantity} {product.unit} ×{" "}
                          {formatPrice(product.price)}
                        </span>
                      </div>

                      <strong>
                        {formatPrice(product.quantity * product.price)}
                      </strong>
                    </div>
                  ))}
                </div>
              </div>

              <div className="commandes-totals">
                <div>
                  <span>Total des produits</span>
                  <strong>
                    {formatPrice(getProductsTotal(selectedOrder.products))}
                  </strong>
                </div>

                <div>
                  <span>Frais de livraison</span>
                  <strong>{formatPrice(selectedOrder.delivery)}</strong>
                </div>

                <div className="commandes-grand-total">
                  <span>Total payé par le client</span>
                  <strong>
                    {formatPrice(
                      getProductsTotal(selectedOrder.products) +
                        selectedOrder.delivery
                    )}
                  </strong>
                </div>
              </div>

              <p className="commandes-extra-info">
                Paiement des produits reçu par :{" "}
                <strong>
                  {selectedOrder.paymentReceiver === "company"
                    ? "Vary Hikari"
                    : "Comptable"}
                </strong>
              </p>

              <p className="commandes-extra-info">
                État du paiement :{" "}
                <strong>
                  {selectedOrder.paymentStatus === "paid"
                    ? "Payé"
                    : "Non payé"}
                </strong>
              </p>

              <p className="commandes-delivery-note">
                Les frais de livraison sont destinés directement au
                livreur. Ils ne constituent pas une recette de Vary Hikari.
              </p>
            </div>

            <div className="commandes-modal-footer">
              <button
                type="button"
                disabled={saving}
                onClick={() => setSelectedOrder(null)}
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Nouvelle commande */}
      {showNewOrder && (
        <div
          className="commandes-overlay"
          onClick={() => !saving && closeNewOrder()}
        >
          <div
            className="commandes-modal commandes-modal-new"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="commandes-modal-header">
              <div>
                <h3>Nouvelle commande</h3>
                <span>Création d'une commande client</span>
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={closeNewOrder}
              >
                <X size={17} />
              </button>
            </div>

            {/* Progression */}
            <div className="commandes-stepper">
              <div className="commandes-stepper-line">
                <div
                  className="commandes-stepper-progress"
                  style={{
                    width: `${((currentStep - 1) / 3) * 100}%`,
                  }}
                />
              </div>

              {[
                { number: 1, label: "Client" },
                { number: 2, label: "Produits" },
                { number: 3, label: "Paiement" },
                { number: 4, label: "Résumé" },
              ].map((step) => (
                <div
                  className={`commandes-step ${
                    currentStep === step.number ? "active" : ""
                  } ${
                    currentStep > step.number ? "completed" : ""
                  }`}
                  key={step.number}
                >
                  <div className="commandes-step-number">
                    {currentStep > step.number ? (
                      <CheckCircle size={14} />
                    ) : (
                      step.number
                    )}
                  </div>

                  <span>{step.label}</span>
                </div>
              ))}
            </div>

            <form
              className="commandes-new-form"
              onSubmit={(e) => {
                // Empêche toute soumission implicite du formulaire.
                e.preventDefault();
              }}
            >
              <div className="commandes-new-body">
                {/* ÉTAPE 1 : CLIENT */}
                {currentStep === 1 && (
                  <div className="commandes-step-content">
                    <div className="commandes-step-heading">
                      <span>01</span>
                      <div>
                        <h4>Informations du client</h4>
                        <p>
                          Sélectionnez un client enregistré dans votre base.
                        </p>
                      </div>
                    </div>

                    <div className="commandes-form-grid">
                      <div className="commandes-form-field full">
                        <label>Nom du client *</label>

                        <div className="commandes-customer-search">
                          <input
                            type="text"
                            placeholder="Commencez à écrire le nom du client..."
                            value={customerSearch}
                            autoComplete="off"
                            onChange={(e) => {
                              setCustomerSearch(e.target.value);
                              setCustomerId("");
                            }}
                          />

                          {customerSearch.trim() !== "" && !selectedCustomer && (
                            <div className="commandes-customer-suggestions">
                              {customerSuggestions.length > 0 ? (
                                customerSuggestions.map((customer) => (
                                  <button
                                    type="button"
                                    key={customer.id}
                                    onClick={() => {
                                      setCustomerId(customer.id);
                                      setCustomerSearch(customer.name);
                                    }}
                                  >
                                    <span className="commandes-customer-suggestion-name">
                                      {customer.name}
                                    </span>

                                    {customer.phone && (
                                      <span className="commandes-customer-suggestion-phone">
                                        {customer.phone}
                                      </span>
                                    )}
                                  </button>
                                ))
                              ) : (
                                <div className="commandes-customer-no-result">
                                  Aucun client trouvé.
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      {selectedCustomer && (
                        <>
                          <div className="commandes-form-field">
                            <label>Téléphone</label>
                            <input
                              type="text"
                              value={selectedCustomer.phone || "Non renseigné"}
                              readOnly
                            />
                          </div>

                          <div className="commandes-form-field">
                            <label>Adresse de livraison</label>
                            <input
                              type="text"
                              value={
                                selectedCustomer.address || "Non renseignée"
                              }
                              readOnly
                            />
                          </div>
                        </>
                      )}
                      <div className="commandes-form-field full">
                      <label>Date de la commande *</label>

                      <input
                        type="date"
                        value={orderDate}
                        onChange={(e) => setOrderDate(e.target.value)}
                        required
                      />

                      <small>
                        Vous pouvez sélectionner une date antérieure.
                      </small>
                    </div>
                    </div>

                    <p className="commandes-form-hint">
                      <Info size={13} />
                      Le client doit être enregistré et actif dans la page
                      Clients.
                    </p>

                    {activeCustomers.length === 0 && (
                      <p className="commandes-form-hint">
                        Aucun client actif disponible.
                      </p>
                    )}
                  </div>
                )}

                {/* ÉTAPE 2 : PRODUITS */}
                {currentStep === 2 && (
                  <div className="commandes-step-content">
                    <div className="commandes-step-heading">
                      <span>02</span>
                      <div>
                        <h4>Produits commandés</h4>
                        <p>
                          Choisissez les produits et indiquez les quantités.
                        </p>
                      </div>
                    </div>

                    <div className="commandes-new-products">
                      {newProducts.map((item, index) => {
                        const product = products.find(
                          (product) => product.id === item.productId
                        );

                        return (
                          <div
                            className="commandes-new-product"
                            key={index}
                          >
                            <div className="commandes-new-product-top">
                              {newProducts.length > 1 && (
                                <button
                                  type="button"
                                  className="commandes-new-product-remove"
                                  onClick={() => removeProduct(index)}
                                >
                                  <Trash2 size={13} />
                                </button>
                              )}
                            </div>

                            <div className="commandes-new-product-fields">
                              <div className="commandes-form-field">
                                <label>Produit</label>

                                <select
                                  value={item.productId}
                                  onChange={(e) =>
                                    updateNewProduct(
                                      index,
                                      "productId",
                                      e.target.value
                                    )
                                  }
                                >
                                  <option value="">
                                    Choisir un produit
                                  </option>

                                  {products.map((product) => (
                                    <option
                                      value={product.id}
                                      key={product.id}
                                    >
                                      {product.name}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div className="commandes-form-field">
                                <label>Quantité ({product?.unit || "kg"})</label>

                                <input
                                  type="number"
                                  min="0.01"
                                  step="0.01"
                                  placeholder="0"
                                  value={item.quantity || ""}
                                  onChange={(e) =>
                                    updateNewProduct(
                                      index,
                                      "quantity",
                                      Number(e.target.value)
                                    )
                                  }
                                />
                              </div>
                            </div>

                            {product && (
                              <div className="commandes-new-product-price">
                                <span>
                                  {formatPrice(Number(product.selling_price))}{" "}
                                  / {product.unit}
                                </span>

                                <strong>
                                  {formatPrice(
                                    Number(product.selling_price) *
                                      item.quantity
                                  )}
                                </strong>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      className="commandes-add-product"
                      onClick={addProduct}
                    >
                      <Plus size={14} />
                      Ajouter un produit
                    </button>

                    <div className="commandes-step-total">
                      <span>Total des produits</span>
                      <strong>{formatPrice(newProductsTotal)}</strong>
                    </div>
                  </div>
                )}

                {/* ÉTAPE 3 : PAIEMENT */}
                {currentStep === 3 && (
                  <div className="commandes-step-content">
                    <div className="commandes-step-heading">
                      <span>03</span>
                      <div>
                        <h4>Paiement et livraison</h4>
                        <p>
                          Définissez les frais et le destinataire du paiement.
                        </p>
                      </div>
                    </div>

                    <div className="commandes-form-grid">
                      <div className="commandes-form-field full">
                        <label>Frais de livraison (Ar)</label>

                        <input
                          type="number"
                          min="0"
                          placeholder="0"
                          value={delivery}
                          onChange={(e) => setDelivery(e.target.value)}
                        />

                        <small>
                          Ces frais sont payés directement au livreur.
                        </small>
                      </div>

                      <div className="commandes-form-field full">
                        <label>
                          Réception du paiement des produits
                        </label>

                        <select
                          value={paymentReceiver}
                          onChange={(e) =>
                            setPaymentReceiver(
                              e.target.value as PaymentReceiver
                            )
                          }
                        >
                          <option value="company">Vary Hikari</option>
                          <option value="accountant">Comptable</option>
                        </select>
                      </div>
                    </div>

                    <div className="commandes-payment-note">
                      <Info size={14} />
                      <p>
                        Le client règle la totalité des produits à la
                        commande. Les frais de livraison restent séparés
                        et ne sont pas comptabilisés comme une recette de
                        Vary Hikari.
                      </p>
                    </div>

                    <div className="commandes-step-total">
                      <span>Total des produits</span>
                      <strong>{formatPrice(newProductsTotal)}</strong>
                    </div>

                    <div className="commandes-step-total">
                      <span>Frais de livraison</span>
                      <strong>{formatPrice(deliveryAmount)}</strong>
                    </div>

                    <div className="commandes-step-total grand">
                      <span>Total à payer par le client</span>
                      <strong>{formatPrice(customerTotal)}</strong>
                    </div>
                  </div>
                )}

                {/* ÉTAPE 4 : RÉCAPITULATIF */}
                {currentStep === 4 && (
                  <div className="commandes-step-content">
                    <div className="commandes-step-heading">
                      <span>04</span>
                      <div>
                        <h4>Récapitulatif de la commande</h4>
                        <p>
                          Vérifiez les informations avant de confirmer.
                        </p>
                      </div>
                    </div>

                    <div className="commandes-review-section">
                      <div className="commandes-review-title">
                        <strong>Informations du client</strong>
                        <button
                          type="button"
                          onClick={() => setCurrentStep(1)}
                        >
                          Modifier
                        </button>
                      </div>

                      <div className="commandes-review-info">
                        <div>
                          <span>Client</span>
                          <strong>{selectedCustomer?.name}</strong>
                        </div>

                        <div>
                          <span>Téléphone</span>
                          <strong>
                            {selectedCustomer?.phone || "Non renseigné"}
                          </strong>
                        </div>

                        <div>
                          <span>Adresse</span>
                          <strong>
                            {selectedCustomer?.address || "Non renseignée"}
                          </strong>
                        </div>
                      </div>
                    </div>

                    <div className="commandes-review-section">
                      <div className="commandes-review-title">
                        <strong>Produits</strong>
                        <button
                          type="button"
                          onClick={() => setCurrentStep(2)}
                        >
                          Modifier
                        </button>
                      </div>

                      <div className="commandes-review-products">
                        {newOrderProducts.map((product, index) => (
                          <div key={`${product.id}-${index}`}>
                            <div>
                              <strong>{product.name}</strong>
                              <span>
                                {product.quantity} {product.unit} ×{" "}
                                {formatPrice(product.price)}
                              </span>
                            </div>

                            <strong>
                              {formatPrice(
                                product.quantity * product.price
                              )}
                            </strong>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="commandes-review-section">
                      <div className="commandes-review-title">
                        <strong>Paiement</strong>
                        <button
                          type="button"
                          onClick={() => setCurrentStep(3)}
                        >
                          Modifier
                        </button>
                      </div>

                      <div className="commandes-review-info">
                        <div>
                          <span>Réception du paiement</span>
                          <strong>
                            {paymentReceiver === "company"
                              ? "Vary Hikari"
                              : "Comptable"}
                          </strong>
                        </div>

                        <div>
                          <span>Frais de livraison</span>
                          <strong>{formatPrice(deliveryAmount)}</strong>
                        </div>
                      </div>
                    </div>

                    <div className="commandes-review-total">
                      <span>Total à payer par le client</span>
                      <strong>{formatPrice(customerTotal)}</strong>
                    </div>

                    <p className="commandes-review-hint">
                      La commande sera créée avec le statut « En attente ».
                      Le stock sera déduit uniquement lors de sa confirmation.
                    </p>
                  </div>
                )}
              </div>

              {/* Pied du formulaire */}
              <div className="commandes-step-footer">
                <div className="commandes-step-counter">
                  Étape {currentStep} sur 4
                </div>

                <div className="commandes-step-actions">
                  {currentStep > 1 && (
                    <button
                      type="button"
                      className="commandes-step-previous"
                      disabled={saving}
                      onClick={handlePreviousStep}
                    >
                      <ChevronLeft size={14} />
                      Précédent
                    </button>
                  )}

                  {currentStep < 4 ? (
                    <button
                      type="button"
                      className="commandes-step-next"
                      onClick={handleNextStep}
                      disabled={
                        saving ||
                        (currentStep === 1 && !isClientStepValid) ||
                        (currentStep === 2 && !isProductsStepValid) ||
                        (currentStep === 3 && !isPaymentStepValid)
                      }
                    >
                      Suivant
                      <ChevronRight size={14} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="commandes-step-next"
                      disabled={!isOrderValid || saving}
                      onClick={handleCreateOrder}
                    >
                      <CheckCircle size={14} />
                      {saving ? "Création..." : "Créer la commande"}
                    </button>
                  )}
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Commandes;
