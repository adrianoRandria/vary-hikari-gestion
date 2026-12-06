
import { useState } from "react";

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
} from "lucide-react";

import { useAuth } from "../../contexts/AuthContext";
import "./Commandes.scss";

type OrderStatus = "En attente" | "Terminée" | "Annulée";
type PaymentReceiver = "Vary Hikari" | "Comptable";

type OrderProduct = {
  name: string;
  quantity: number;
  unit: string;
  price: number;
};

type Order = {
  reference: string;
  client: string;
  phone?: string;
  address?: string;
  date: string;
  products: OrderProduct[];
  delivery: number;
  paymentReceiver: PaymentReceiver;
  status: OrderStatus;
};

type ProductCatalogItem = {
  name: string;
  price: number;
  unit: string;
};

type NewOrderProduct = {
  name: string;
  quantity: number;
};

const productCatalog: ProductCatalogItem[] = [
  { name: "Riz basmati", price: 8000, unit: "kg" },
  { name: "Riz à sushi", price: 10000, unit: "kg" },
  { name: "Riz philippin", price: 8000, unit: "kg" },
];

const initialOrders: Order[] = [
  {
    reference: "CMD-001",
    client: "Jean Rakoto",
    date: "05/12/2026",
    products: [
      { name: "Riz basmati", quantity: 5, unit: "kg", price: 8000 },
      { name: "Riz à sushi", quantity: 4, unit: "kg", price: 10000 },
    ],
    delivery: 5000,
    paymentReceiver: "Vary Hikari",
    status: "Terminée",
  },
  {
    reference: "CMD-002",
    client: "Marie Rasoanaivo",
    date: "05/12/2026",
    products: [
      { name: "Riz philippin", quantity: 10, unit: "kg", price: 8000 },
      { name: "Riz basmati", quantity: 5, unit: "kg", price: 8000 },
    ],
    delivery: 8000,
    paymentReceiver: "Comptable",
    status: "En attente",
  },
  {
    reference: "CMD-003",
    client: "Hery Andriam",
    date: "04/12/2026",
    products: [
      { name: "Riz à sushi", quantity: 3, unit: "kg", price: 10000 },
      { name: "Riz basmati", quantity: 1.875, unit: "kg", price: 8000 },
    ],
    delivery: 5000,
    paymentReceiver: "Vary Hikari",
    status: "Terminée",
  },
  {
    reference: "CMD-004",
    client: "Sarah Rakoto",
    date: "04/12/2026",
    products: [
      { name: "Riz basmati", quantity: 5, unit: "kg", price: 8000 },
      { name: "Riz philippin", quantity: 7.5, unit: "kg", price: 8000 },
    ],
    delivery: 7000,
    paymentReceiver: "Vary Hikari",
    status: "Annulée",
  },
  {
    reference: "CMD-005",
    client: "Nina Randria",
    date: "03/12/2026",
    products: [
      { name: "Riz à sushi", quantity: 10, unit: "kg", price: 10000 },
      { name: "Riz basmati", quantity: 6.25, unit: "kg", price: 8000 },
    ],
    delivery: 10000,
    paymentReceiver: "Comptable",
    status: "En attente",
  },
];

function formatPrice(price: number) {
  return new Intl.NumberFormat("fr-FR").format(price) + " Ar";
}

function getProductsTotal(products: OrderProduct[]) {
  return products.reduce(
    (total, product) => total + product.quantity * product.price,
    0
  );
}

function getProductCount(products: OrderProduct[]) {
  return products.length;
}

function Commandes() {
  const { isAdmin } = useAuth();

  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("Toutes");
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [showNewOrder, setShowNewOrder] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);

  // Formulaire nouvelle commande
  const [client, setClient] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [delivery, setDelivery] = useState("0");
  const [paymentReceiver, setPaymentReceiver] =
    useState<PaymentReceiver>("Vary Hikari");

  const [newProducts, setNewProducts] = useState<NewOrderProduct[]>([
    { name: "", quantity: 1 },
  ]);

  // Validation des étapes
  const isClientStepValid = client.trim().length > 0;

  const isProductsStepValid =
    newProducts.length > 0 &&
    newProducts.every(
      (product) =>
        product.name.trim() !== "" &&
        productCatalog.some((item) => item.name === product.name) &&
        Number.isFinite(product.quantity) &&
        product.quantity > 0
    );

  const isPaymentStepValid =
    (delivery.trim() === "" ||
      (Number.isFinite(Number(delivery)) && Number(delivery) >= 0)) &&
    Boolean(paymentReceiver);

  const isOrderValid =
    isClientStepValid &&
    isProductsStepValid &&
    isPaymentStepValid;

  const handleNextStep = () => {
    if (!isAdmin) return;
    if (currentStep === 1 && !isClientStepValid) return;
    if (currentStep === 2 && !isProductsStepValid) return;
    if (currentStep === 3 && !isPaymentStepValid) return;

    setCurrentStep((step) => Math.min(step + 1, 4));
  };

  const handlePreviousStep = () => {
    if (!isAdmin) return;
    setCurrentStep((step) => Math.max(step - 1, 1));
  };

  const resetNewOrder = () => {
    setClient("");
    setPhone("");
    setAddress("");
    setDelivery("0");
    setPaymentReceiver("Vary Hikari");
    setNewProducts([{ name: "", quantity: 1 }]);
    setCurrentStep(1);
  };

  const openNewOrder = () => {
    if (!isAdmin) return;

    resetNewOrder();
    setShowNewOrder(true);
  };

  const closeNewOrder = () => {
    resetNewOrder();
    setShowNewOrder(false);
  };

  const handleStatusChange = (status: OrderStatus) => {
    if (!isAdmin || !selectedOrder) return;

    const updatedOrder = { ...selectedOrder, status };

    setOrders((currentOrders) =>
      currentOrders.map((order) =>
        order.reference === selectedOrder.reference
          ? updatedOrder
          : order
      )
    );

    setSelectedOrder(updatedOrder);
  };

  const updateNewProduct = (
    index: number,
    field: keyof NewOrderProduct,
    value: string | number
  ) => {
    if (!isAdmin) return;

    setNewProducts((current) =>
      current.map((product, i) =>
        i === index ? { ...product, [field]: value } : product
      )
    );
  };

  const addProduct = () => {
    if (!isAdmin) return;

    setNewProducts((current) => [
      ...current,
      { name: "", quantity: 1 },
    ]);
  };

  const removeProduct = (index: number) => {
    if (!isAdmin) return;

    setNewProducts((current) =>
      current.length === 1
        ? current
        : current.filter((_, i) => i !== index)
    );
  };

  const getNewOrderProducts = (): OrderProduct[] => {
    return newProducts
      .filter((product) => product.name !== "")
      .map((product) => {
        const catalogProduct = productCatalog.find(
          (item) => item.name === product.name
        )!;

        return {
          name: catalogProduct.name,
          quantity: product.quantity,
          unit: catalogProduct.unit,
          price: catalogProduct.price,
        };
      });
  };

  const newOrderProducts = getNewOrderProducts();
  const newProductsTotal = getProductsTotal(newOrderProducts);
  const deliveryAmount =
    delivery.trim() === "" ? 0 : Math.max(0, Number(delivery) || 0);
  const customerTotal = newProductsTotal + deliveryAmount;

  const handleCreateOrder = () => {
    if (!isAdmin || !isOrderValid) return;

    const products = getNewOrderProducts();

    if (!client.trim() || products.length === 0) return;

    if (
      products.some(
        (product) =>
          product.quantity <= 0 || !Number.isFinite(product.quantity)
      )
    ) {
      return;
    }

    const nextNumber =
      Math.max(
        0,
        ...orders.map((order) => {
          const number = Number(order.reference.replace("CMD-", ""));
          return Number.isNaN(number) ? 0 : number;
        })
      ) + 1;

    const newOrder: Order = {
      reference: `CMD-${String(nextNumber).padStart(3, "0")}`,
      client: client.trim(),
      phone: phone.trim(),
      address: address.trim(),
      date: new Date().toLocaleDateString("fr-FR"),
      products,
      delivery: deliveryAmount,
      paymentReceiver,
      status: "En attente",
    };

    setOrders((currentOrders) => [newOrder, ...currentOrders]);

    resetNewOrder();
    setShowNewOrder(false);
  };

  const filteredOrders = orders.filter((order) => {
    const matchesSearch =
      order.reference.toLowerCase().includes(search.toLowerCase()) ||
      order.client.toLowerCase().includes(search.toLowerCase());

    const matchesFilter =
      filter === "Toutes" || order.status === filter;

    return matchesSearch && matchesFilter;
  });

  const totalOrders = orders.length;

  const pendingOrders = orders.filter(
    (order) => order.status === "En attente"
  ).length;

  const completedOrders = orders.filter(
    (order) => order.status === "Terminée"
  ).length;

  const cancelledOrders = orders.filter(
    (order) => order.status === "Annulée"
  ).length;

  return (
    <div className="commandes">
      <div className="commandes-header">
        <div>
          <h2>Commandes</h2>
          <p>Consultez et gérez les commandes de vos clients.</p>
        </div>

        {isAdmin && (
          <button
            className="commandes-add"
            onClick={openNewOrder}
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
            <strong>{totalOrders}</strong>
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

          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="Toutes">Toutes les commandes</option>
            <option value="En attente">En attente</option>
            <option value="Terminée">Terminées</option>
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
              {filteredOrders.map((order) => (
                <tr key={order.reference}>
                  <td className="commandes-reference">
                    {order.reference}
                  </td>

                  <td>{order.client}</td>
                  <td>{order.date}</td>
                  <td>{getProductCount(order.products)} produit(s)</td>

                  <td className="commandes-price">
                    {formatPrice(getProductsTotal(order.products))}
                  </td>

                  <td>{formatPrice(order.delivery)}</td>

                  <td>
                    <span
                      className={`commandes-status ${order.status
                        .toLowerCase()
                        .replace(" ", "-")}`}
                    >
                      {order.status}
                    </span>
                  </td>

                  <td>
                    <button
                      className="commandes-view"
                      title="Voir les détails"
                      onClick={() => setSelectedOrder(order)}
                    >
                      <Info size={15} />
                    </button>
                  </td>
                </tr>
              ))}

              {filteredOrders.length === 0 && (
                <tr>
                  <td colSpan={8} className="commandes-empty">
                    Aucune commande trouvée.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Détails de la commande */}
      {selectedOrder && (
        <div
          className="commandes-overlay"
          onClick={() => setSelectedOrder(null)}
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

              <button onClick={() => setSelectedOrder(null)}>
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
                  <strong>{selectedOrder.date}</strong>
                </div>

                <div>
                  <span>Statut de la commande</span>

                  {isAdmin ? (
                    <select
                      className="commandes-status-select"
                      value={selectedOrder.status}
                      onChange={(e) =>
                        handleStatusChange(e.target.value as OrderStatus)
                      }
                    >
                      <option value="En attente">En attente</option>
                      <option value="Terminée">Terminée</option>
                      <option value="Annulée">Annulée</option>
                    </select>
                  ) : (
                    <span
                      className={`commandes-status ${selectedOrder.status
                        .toLowerCase()
                        .replace(" ", "-")}`}
                    >
                      {selectedOrder.status}
                    </span>
                  )}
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
                <strong>{selectedOrder.paymentReceiver}</strong>
              </p>

              <p className="commandes-delivery-note">
                Les frais de livraison sont destinés directement au
                livreur. Ils ne constituent pas une recette de Vary Hikari.
              </p>
            </div>

            <div className="commandes-modal-footer">
              <button onClick={() => setSelectedOrder(null)}>
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Nouvelle commande */}
      {showNewOrder && isAdmin && (
        <div
          className="commandes-overlay"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closeNewOrder();
            }
          }}
        >
          <div
            className="commandes-modal commandes-modal-new"
            onClick={(e) => e.stopPropagation()}
          >
            {/* En-tête */}
            <div className="commandes-modal-header">
              <div>
                <h3>Nouvelle commande</h3>
                <span>Création d'une commande client</span>
              </div>

              <button type="button" onClick={closeNewOrder}>
                <X size={17} />
              </button>
            </div>

            {/* Progression */}
            <div className="commandes-stepper">
              <div className="commandes-stepper-line">
                <div
                  className="commandes-stepper-progress"
                  style={{ width: `${((currentStep - 1) / 3) * 100}%` }}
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
                  } ${currentStep > step.number ? "completed" : ""}`}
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

            <div className="commandes-new-form">
              <div className="commandes-new-body">
                {/* ÉTAPE 1 : CLIENT */}
                {currentStep === 1 && (
                  <div className="commandes-step-content">
                    <div className="commandes-step-heading">
                      <span>01</span>
                      <div>
                        <h4>Informations du client</h4>
                        <p>Renseignez les coordonnées du client.</p>
                      </div>
                    </div>

                    <div className="commandes-form-grid">
                      <div className="commandes-form-field full">
                        <label>Nom du client *</label>
                        <input
                          type="text"
                          placeholder="Ex : Jean Rakoto"
                          value={client}
                          onChange={(e) => setClient(e.target.value)}
                          autoFocus
                        />
                      </div>

                      <div className="commandes-form-field">
                        <label>Téléphone</label>
                        <input
                          type="tel"
                          placeholder="Ex : 034 00 000 00"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                        />
                      </div>

                      <div className="commandes-form-field">
                        <label>Adresse de livraison</label>
                        <input
                          type="text"
                          placeholder="Ex : Antananarivo"
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                        />
                      </div>
                    </div>

                    <p className="commandes-form-hint">
                      <Info size={13} />
                      Le nom du client est obligatoire pour continuer.
                    </p>
                  </div>
                )}

                {/* ÉTAPE 2 : PRODUITS */}
                {currentStep === 2 && (
                  <div className="commandes-step-content">
                    <div className="commandes-step-heading">
                      <span>02</span>
                      <div>
                        <h4>Produits commandés</h4>
                        <p>Choisissez les produits et indiquez les quantités.</p>
                      </div>
                    </div>

                    <div className="commandes-new-products">
                      {newProducts.map((product, index) => {
                        const catalogProduct = productCatalog.find(
                          (item) => item.name === product.name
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
                                  value={product.name}
                                  onChange={(e) =>
                                    updateNewProduct(
                                      index,
                                      "name",
                                      e.target.value
                                    )
                                  }
                                >
                                  <option value="">Choisir un produit</option>

                                  {productCatalog.map((item) => (
                                    <option
                                      value={item.name}
                                      key={item.name}
                                    >
                                      {item.name}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div className="commandes-form-field">
                                <label>Quantité (kg)</label>
                                <input
                                  type="number"
                                  min="0.01"
                                  step="0.01"
                                  placeholder="0"
                                  value={product.quantity || ""}
                                  onChange={(e) =>
                                    updateNewProduct(
                                      index,
                                      "quantity",
                                      e.target.value === ""
                                        ? 0
                                        : Number(e.target.value)
                                    )
                                  }
                                />
                              </div>
                            </div>

                            {catalogProduct && (
                              <div className="commandes-new-product-price">
                                <span>
                                  {formatPrice(catalogProduct.price)} /{" "}
                                  {catalogProduct.unit}
                                </span>

                                <strong>
                                  {formatPrice(
                                    catalogProduct.price * product.quantity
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
                        <p>Définissez les frais et le destinataire du paiement.</p>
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
                        <label>Réception du paiement des produits</label>
                        <select
                          value={paymentReceiver}
                          onChange={(e) =>
                            setPaymentReceiver(
                              e.target.value as PaymentReceiver
                            )
                          }
                        >
                          <option value="Vary Hikari">Vary Hikari</option>
                          <option value="Comptable">Comptable</option>
                        </select>
                      </div>
                    </div>

                    <div className="commandes-payment-note">
                      <Info size={14} />
                      <p>
                        Le client règle la totalité des produits à la commande.
                        Les frais de livraison restent séparés et ne sont pas
                        comptabilisés comme une recette de Vary Hikari.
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
                        <p>Vérifiez les informations avant de confirmer.</p>
                      </div>
                    </div>

                    <div className="commandes-review-section">
                      <div className="commandes-review-title">
                        <strong>Informations du client</strong>
                        <button type="button" onClick={() => setCurrentStep(1)}>
                          Modifier
                        </button>
                      </div>

                      <div className="commandes-review-info">
                        <div>
                          <span>Client</span>
                          <strong>{client}</strong>
                        </div>

                        <div>
                          <span>Téléphone</span>
                          <strong>{phone || "Non renseigné"}</strong>
                        </div>

                        <div>
                          <span>Adresse</span>
                          <strong>{address || "Non renseignée"}</strong>
                        </div>
                      </div>
                    </div>

                    <div className="commandes-review-section">
                      <div className="commandes-review-title">
                        <strong>Produits</strong>
                        <button type="button" onClick={() => setCurrentStep(2)}>
                          Modifier
                        </button>
                      </div>

                      <div className="commandes-review-products">
                        {newOrderProducts.map((product, index) => (
                          <div key={`${product.name}-${index}`}>
                            <div>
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

                    <div className="commandes-review-section">
                      <div className="commandes-review-title">
                        <strong>Paiement</strong>
                        <button type="button" onClick={() => setCurrentStep(3)}>
                          Modifier
                        </button>
                      </div>

                      <div className="commandes-review-info">
                        <div>
                          <span>Réception du paiement</span>
                          <strong>{paymentReceiver}</strong>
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
                      Vérifiez les informations. La commande sera créée avec le
                      statut « En attente ».
                    </p>
                  </div>
                )}
              </div>

              {/* Pied de formulaire */}
              <div className="commandes-step-footer">
                <div className="commandes-step-counter">
                  Étape {currentStep} sur 4
                </div>

                <div className="commandes-step-actions">
                  {currentStep > 1 && (
                    <button
                      type="button"
                      className="commandes-step-previous"
                      onClick={handlePreviousStep}
                    >
                      Précédent
                    </button>
                  )}

                  {currentStep < 4 ? (
                    <button
                      type="button"
                      className="commandes-step-next"
                      onClick={handleNextStep}
                      disabled={
                        (currentStep === 1 && !isClientStepValid) ||
                        (currentStep === 2 && !isProductsStepValid) ||
                        (currentStep === 3 && !isPaymentStepValid)
                      }
                    >
                      Suivant
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="commandes-step-next"
                      disabled={!isOrderValid}
                      onClick={handleCreateOrder}
                    >
                      <CheckCircle size={14} />
                      Créer la commande
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Commandes;
