
import {
  ShoppingBag,
  Wallet,
  Package,
  Users,
  ArrowUpRight,
  ArrowDownRight,
  Clock,
} from "lucide-react";

import "./Dashboard.scss";

function Dashboard() {
  const cards = [
    {
      title: "Commandes",
      value: "10",
      description: "Nombre total de commandes",
      icon: ShoppingBag,
    },
    {
      title: "Ventes",
      value: "—",
      description: "Total des ventes",
      icon: Wallet,
    },
    {
      title: "Stock disponible",
      value: "—",
      description: "Quantité totale en stock",
      icon: Package,
    },
    {
      title: "Clients",
      value: "—",
      description: "Nombre de clients",
      icon: Users,
    },
  ];

  return (
    <div className="dashboard">
      <div className="dashboard-welcome">
        <div>
          <h2>Vue d'ensemble</h2>
          <p>Retrouvez ici les informations principales de votre activité.</p>
        </div>
      </div>

      <div className="dashboard-cards">
        {cards.map((card) => {
          // const Icon = card.icon;

          return (
            <div className="dashboard-card" key={card.title}>
              <strong>{card.value}</strong>
              <h3>{card.title}</h3>
              {/* <p>{card.description}</p> */}
            </div>
          );
        })}
      </div>

      <div className="dashboard-bottom">
        <section className="dashboard-panel">
          <div className="dashboard-panel-heading">
            <div>
              <h3>Activité récente</h3>
              <p>Les dernières opérations effectuées</p>
            </div>

            <Clock size={15} />
          </div>

          <div className="dashboard-empty">
            <div className="dashboard-empty-icon">
              <ShoppingBag size={19} />
            </div>

            <strong>Aucune activité pour le moment</strong>
            <p>Les nouvelles opérations apparaîtront ici.</p>
          </div>
        </section>

        <section className="dashboard-panel">
          <div className="dashboard-panel-heading">
            <div>
              <h3>Situation financière</h3>
              <p>Résumé des mouvements financiers</p>
            </div>

            <Wallet size={15} />
          </div>

          <div className="dashboard-finance">
            <div>
              <span>Entrées comptables</span>
              <strong>—</strong>
              <ArrowUpRight size={16} />
            </div>

            <div>
              <span>Sorties comptables</span>
              <strong>—</strong>
              <ArrowDownRight size={16} />
            </div>

            <div>
              <span>Solde comptable</span>
              <strong>—</strong>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default Dashboard;
