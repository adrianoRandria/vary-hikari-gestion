
import { useState } from "react";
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
import "./Rapports.scss";

type Period = "7 jours" | "30 jours" | "12 mois";

const salesData: Record<Period, { label: string; amount: number }[]> = {
  "7 jours": [
    { label: "Lun", amount: 420000 },
    { label: "Mar", amount: 680000 },
    { label: "Mer", amount: 510000 },
    { label: "Jeu", amount: 850000 },
    { label: "Ven", amount: 620000 },
    { label: "Sam", amount: 950000 },
    { label: "Dim", amount: 730000 },
  ],
  "30 jours": [
    { label: "Sem. 1", amount: 2800000 },
    { label: "Sem. 2", amount: 3500000 },
    { label: "Sem. 3", amount: 2400000 },
    { label: "Sem. 4", amount: 4100000 },
  ],
  "12 mois": [
    { label: "Jan", amount: 3200000 },
    { label: "Fév", amount: 2800000 },
    { label: "Mar", amount: 4100000 },
    { label: "Avr", amount: 3500000 },
    { label: "Mai", amount: 4800000 },
    { label: "Juin", amount: 3900000 },
    { label: "Juil", amount: 5200000 },
    { label: "Août", amount: 4300000 },
    { label: "Sept", amount: 5700000 },
    { label: "Oct", amount: 4900000 },
    { label: "Nov", amount: 6200000 },
    { label: "Déc", amount: 5500000 },
  ],
};

const topProducts = [
  {
    name: "Riz à sushi",
    quantity: 245,
    revenue: 2450000,
    percentage: 85,
  },
  {
    name: "Riz basmati",
    quantity: 186,
    revenue: 1488000,
    percentage: 65,
  },
  {
    name: "Riz philippin",
    quantity: 124,
    revenue: 992000,
    percentage: 43,
  },
];

const stockData = [
  { name: "Riz à sushi", quantity: 85, unit: "kg", status: "Normal" },
  { name: "Riz basmati", quantity: 24, unit: "kg", status: "Faible" },
  { name: "Riz philippin", quantity: 120, unit: "kg", status: "Normal" },
];

const formatAmount = (amount: number) =>
  new Intl.NumberFormat("fr-FR").format(amount) + " Ar";

function Rapports() {
  const [period, setPeriod] = useState<Period>("7 jours");

  const currentData = salesData[period];
  const maxAmount = Math.max(...currentData.map((item) => item.amount));

  const totalSales = currentData.reduce(
    (total, item) => total + item.amount,
    0
  );

  const handleExport = () => {
    const rows = [
      ["Période", period],
      ["Indicateur", "Valeur"],
      ["Chiffre d'affaires", formatAmount(14850000)],
      ["Commandes", "186"],
      ["Panier moyen", formatAmount(79838)],
      [],
      ["Évolution des ventes"],
      ["Période", "Montant (Ar)"],
      ...currentData.map((item) => [item.label, String(item.amount)]),
      [],
      ["Produits les plus vendus"],
      ["Produit", "Quantité (kg)", "Chiffre d'affaires (Ar)"],
      ...topProducts.map((product) => [
        product.name,
        String(product.quantity),
        String(product.revenue),
      ]),
    ];

    const csv = rows
      .map((row) => row.map((cell) => `"${cell ?? ""}"`).join(";"))
      .join("\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "rapport-vary-hikari.csv";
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
              onChange={(event) => setPeriod(event.target.value as Period)}
            >
              <option value="7 jours">7 derniers jours</option>
              <option value="30 jours">30 derniers jours</option>
              <option value="12 mois">12 derniers mois</option>
            </select>
          </div>

          <button className="rapports-export-button" onClick={handleExport}>
            <Download size={14} />
            Exporter
          </button>
        </div>
      </div>

      {/* Indicateurs principaux */}
      <div className="rapports-stats">
        <div className="rapports-stat-card">
          <div className="rapports-stat-top">
            <span>Chiffre d'affaires</span>
            <div className="rapports-stat-icon gold">
              <Wallet size={17} />
            </div>
          </div>

          <h3>14 850 000 Ar</h3>

          <div className="rapports-stat-evolution positive">
            <ArrowUpRight size={13} />
            <strong>12,8 %</strong>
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

          <h3>186</h3>

          <div className="rapports-stat-evolution positive">
            <ArrowUpRight size={13} />
            <strong>8,4 %</strong>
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

          <h3>79 838 Ar</h3>

          <div className="rapports-stat-evolution positive">
            <ArrowUpRight size={13} />
            <strong>4,2 %</strong>
            <span>vs période précédente</span>
          </div>
        </div>

        <div className="rapports-stat-card">
          <div className="rapports-stat-top">
            <span>Produits vendus</span>
            <div className="rapports-stat-icon purple">
              <Package size={17} />
            </div>
          </div>

          <h3>555 kg</h3>

          <div className="rapports-stat-evolution negative">
            <ArrowDownRight size={13} />
            <strong>2,1 %</strong>
            <span>vs période précédente</span>
          </div>
        </div>
      </div>

      {/* Graphique des ventes */}
      <section className="rapports-card rapports-sales-card">
        <div className="rapports-card-header">
          <div>
            <h3>Évolution des ventes</h3>
            <p>Montant des ventes selon la période sélectionnée.</p>
          </div>

          <div className="rapports-chart-total">
            <span>Total de la période</span>
            <strong>{formatAmount(totalSales)}</strong>
          </div>
        </div>

        <div className="rapports-chart">
          <div className="rapports-chart-y-axis">
            <span>{formatAmount(maxAmount)}</span>
            <span>{formatAmount(maxAmount * 0.75)}</span>
            <span>{formatAmount(maxAmount * 0.5)}</span>
            <span>{formatAmount(maxAmount * 0.25)}</span>
            <span>0 Ar</span>
          </div>

          <div className="rapports-chart-content">
            <div className="rapports-chart-grid">
              {[0, 1, 2, 3, 4].map((line) => (
                <div key={line} />
              ))}
            </div>

            <div className="rapports-chart-bars">
              {currentData.map((item) => (
                <div className="rapports-chart-column" key={item.label}>
                  <div className="rapports-chart-bar-wrapper">
                    <div
                      className="rapports-chart-bar"
                      style={{
                        height: `${(item.amount / maxAmount) * 100}%`,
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
      </section>

      {/* Produits et stocks */}
      <div className="rapports-bottom-grid">
        <section className="rapports-card">
          <div className="rapports-card-header">
            <div>
              <h3>Produits les plus vendus</h3>
              <p>Classement par quantité vendue.</p>
            </div>

            <BarChart3 size={17} />
          </div>

          <div className="rapports-products-list">
            {topProducts.map((product, index) => (
              <div className="rapports-product-item" key={product.name}>
                <div className="rapports-product-info">
                  <div className="rapports-product-rank">
                    {index + 1}
                  </div>

                  <div className="rapports-product-details">
                    <strong>{product.name}</strong>
                    <span>{product.quantity} kg vendus</span>
                  </div>
                </div>

                <div className="rapports-product-result">
                  <strong>{formatAmount(product.revenue)}</strong>
                  <div className="rapports-progress">
                    <div style={{ width: `${product.percentage}%` }} />
                  </div>
                </div>
              </div>
            ))}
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
            {stockData.map((stock) => (
              <div className="rapports-stock-item" key={stock.name}>
                <div>
                  <strong>{stock.name}</strong>
                  <span>
                    {stock.quantity} {stock.unit} disponibles
                  </span>
                </div>

                <span
                  className={`rapports-stock-status ${
                    stock.status === "Faible" ? "low" : "normal"
                  }`}
                >
                  {stock.status}
                </span>
              </div>
            ))}
          </div>

          <div className="rapports-stock-note">
            <Package size={14} />
            <span>
              Les alertes de stock seront calculées automatiquement à partir
              des quantités disponibles.
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}

export default Rapports;
