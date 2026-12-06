
import { useMemo, useState, type FormEvent } from "react";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  Clock,
  Plus,
  Search,
  Eye,
  CheckCircle2,
  X,
  Receipt,
} from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import "./Comptabilite.scss";

type Category =
  | "Paiement fournisseur"
  | "Dépense"
  | "Transfert"
  | "Autre sortie";

type Direction = "Entrée" | "Sortie";
type Status = "Confirmé" | "En attente";

interface Transaction {
  id: string;
  reference: string;
  date: string;
  category: Category;
  direction: Direction;
  party: string;
  amount: number;
  paymentMethod: string;
  status: Status;
  notes: string;
}

const formatAmount = (amount: number) =>
  new Intl.NumberFormat("fr-FR").format(amount) + " Ar";

const formatDate = (date: string) =>
  new Date(date + "T00:00:00").toLocaleDateString("fr-FR");

const today = () => new Date().toISOString().split("T")[0];

function Comptabilite() {
  const { isAdmin } = useAuth();

  const [transactions, setTransactions] = useState<Transaction[]>([]);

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
  });

  // Calcul du solde uniquement avec les transactions confirmées
  const balance = useMemo(() => {
    return transactions.reduce((total, transaction) => {
      if (transaction.status !== "Confirmé") return total;

      return transaction.direction === "Entrée"
        ? total + transaction.amount
        : total - transaction.amount;
    }, 0);
  }, [transactions]);

  // Total des entrées confirmées du mois
  const monthlyIncome = useMemo(() => {
    const month = today().slice(0, 7);

    return transactions
      .filter(
        (transaction) =>
          transaction.status === "Confirmé" &&
          transaction.direction === "Entrée" &&
          transaction.date.startsWith(month)
      )
      .reduce((total, transaction) => total + transaction.amount, 0);
  }, [transactions]);

  // Total des sorties confirmées du mois
  const monthlyExpenses = useMemo(() => {
    const month = today().slice(0, 7);

    return transactions
      .filter(
        (transaction) =>
          transaction.status === "Confirmé" &&
          transaction.direction === "Sortie" &&
          transaction.date.startsWith(month)
      )
      .reduce((total, transaction) => total + transaction.amount, 0);
  }, [transactions]);

  // Montant total des opérations en attente
  const pendingAmount = useMemo(() => {
    return transactions
      .filter((transaction) => transaction.status === "En attente")
      .reduce((total, transaction) => total + transaction.amount, 0);
  }, [transactions]);

  // Filtrage de l'historique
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

  // Changement de catégorie
  const handleCategoryChange = (category: Category) => {
    if (!isAdmin) return;

    setForm({
      ...form,
      category,
      direction: "Sortie",
      status: category === "Transfert" ? "En attente" : "Confirmé",
    });
  };

  // Changement du sens d'un transfert
  const handleDirectionChange = (direction: Direction) => {
    if (!isAdmin) return;

    setForm({
      ...form,
      direction,
      status: "En attente",
    });
  };

  // Réinitialisation du formulaire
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
    });
  };

  // Ajout d'une transaction
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!isAdmin) return;

    const amount = Number(form.amount);

    if (!form.party.trim() || !amount || amount <= 0) return;

    const transaction: Transaction = {
      id: crypto.randomUUID(),
      reference: `TR-${Date.now().toString().slice(-8)}`,
      date: form.date,
      category: form.category,
      direction: form.direction,
      party: form.party.trim(),
      amount,
      paymentMethod: form.paymentMethod,
      // Un transfert doit toujours être vérifié avant confirmation.
      status: form.category === "Transfert" ? "En attente" : form.status,
      notes: form.notes.trim(),
    };

    setTransactions((previous) => [transaction, ...previous]);

    resetForm();
    setShowForm(false);
  };

  // Confirmation après vérification réelle du mouvement d'argent
  const confirmTransaction = (id: string) => {
    if (!isAdmin) return;

    setTransactions((previous) =>
      previous.map((transaction) =>
        transaction.id === id
          ? { ...transaction, status: "Confirmé" }
          : transaction
      )
    );

    setSelectedTransaction(null);
  };

  return (
    <div className="comptabilite-page">
      <div className="comptabilite-header">
        <div>
          <h2>Comptabilité</h2>
          <p>Suivez les mouvements d'argent du comptable.</p>
        </div>

        {isAdmin && (
          <button
            className="comptabilite-add-button"
            onClick={() => setShowForm(true)}
          >
            <Plus size={15} />
            Nouvelle opération
          </button>
        )}
      </div>

      {/* Solde principal */}
      <div className="comptabilite-balance">
        <div className="comptabilite-balance-info">
          <span>Solde actuel du comptable</span>
          <h3>{formatAmount(balance)}</h3>
          <p>Solde calculé à partir des mouvements confirmés</p>
        </div>

        <div className="comptabilite-balance-icon">
          <Wallet size={19} />
        </div>
      </div>

      {/* Statistiques */}
      <div className="comptabilite-stats">
        <div className="comptabilite-stat-card">
          <div className="comptabilite-stat-icon income">
            <TrendingUp size={17} />
          </div>

          <div>
            <span>Entrées du mois</span>
            <h3>{formatAmount(monthlyIncome)}</h3>
          </div>
        </div>

        <div className="comptabilite-stat-card">
          <div className="comptabilite-stat-icon expense">
            <TrendingDown size={17} />
          </div>

          <div>
            <span>Sorties du mois</span>
            <h3>{formatAmount(monthlyExpenses)}</h3>
          </div>
        </div>

        <div className="comptabilite-stat-card">
          <div className="comptabilite-stat-icon pending">
            <Clock size={17} />
          </div>

          <div>
            <span>En attente</span>
            <h3>{formatAmount(pendingAmount)}</h3>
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
              .filter(
                (transaction) => transaction.status === "En attente"
              )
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
              {filteredTransactions.length > 0 ? (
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

      {/* Formulaire d'ajout : administrateur uniquement */}
      {showForm && isAdmin && (
        <div
          className="comptabilite-overlay"
          onClick={() => setShowForm(false)}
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

              <button onClick={() => setShowForm(false)}>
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
                  >
                    <option value="Paiement fournisseur">
                      Paiement fournisseur
                    </option>
                    <option value="Dépense">Dépense</option>
                    <option value="Transfert">Transfert</option>
                    <option value="Autre sortie">Autre sortie</option>
                  </select>
                </div>

                {form.category === "Transfert" && (
                  <div className="comptabilite-field">
                    <label>Sens du transfert</label>
                    <select
                      value={form.direction}
                      onChange={(event) =>
                        handleDirectionChange(event.target.value as Direction)
                      }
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

                <div className="comptabilite-field">
                  <label>
                    {form.direction === "Entrée"
                      ? "Origine du transfert"
                      : form.category === "Paiement fournisseur"
                        ? "Fournisseur"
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
                  />
                </div>

                <div className="comptabilite-form-row">
                  <div className="comptabilite-field">
                    <label>Montant (Ar)</label>
                    <input
                      type="number"
                      min="1"
                      placeholder="Ex : 150000"
                      value={form.amount}
                      onChange={(event) =>
                        setForm({ ...form, amount: event.target.value })
                      }
                      required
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
                    />
                  </div>
                </div>

                <div className="comptabilite-field">
                  <label>Mode de paiement</label>
                  <select
                    value={form.paymentMethod}
                    onChange={(event) =>
                      setForm({ ...form, paymentMethod: event.target.value })
                    }
                  >
                    <option value="Espèces">Espèces</option>
                    <option value="Mobile Money">Mobile Money</option>
                    <option value="Virement bancaire">Virement bancaire</option>
                    <option value="Chèque">Chèque</option>
                  </select>
                </div>

                {form.category === "Transfert" && (
                  <div className="comptabilite-confirm-info">
                    <Clock size={15} />
                    <span>
                      Ce transfert sera enregistré en attente. Il ne modifiera
                      le solde qu'après vérification et confirmation.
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
                  />
                </div>
              </div>

              <div className="comptabilite-modal-footer">
                <button
                  type="button"
                  className="comptabilite-cancel-button"
                  onClick={() => setShowForm(false)}
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  className="comptabilite-submit-button"
                >
                  Enregistrer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Détails d'une opération : consultation pour tous les rôles */}
      {selectedTransaction && (
        <div
          className="comptabilite-overlay"
          onClick={() => setSelectedTransaction(null)}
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

              <button onClick={() => setSelectedTransaction(null)}>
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
              >
                Fermer
              </button>

              {isAdmin &&
                selectedTransaction.status === "En attente" && (
                  <button
                    className="comptabilite-submit-button"
                    onClick={() =>
                      confirmTransaction(selectedTransaction.id)
                    }
                  >
                    <CheckCircle2 size={15} />
                    Confirmer l'opération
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
