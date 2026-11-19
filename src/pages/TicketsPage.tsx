import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CreateTicketDialog } from "../components/CreateTicketDialog";
import { TicketStatusBadge } from "../components/TicketStatusBadge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Input } from "../components/ui/Input";
import { useLocale } from "../i18n/LocaleProvider";
import {
  createTicket,
  listTickets,
  subscribeToTickets,
  unsubscribeFromTickets,
  type CreateTicketPayload
} from "../services/ticketsService";
import type { Ticket, TicketStatus } from "../types/supabase";

export function TicketsPage(): JSX.Element {
  const navigate = useNavigate();
  const { t } = useLocale();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [statusFilter, setStatusFilter] = useState<TicketStatus | "all">("all");
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  const fetchTickets = async () => {
    const result = await listTickets({
      status: statusFilter === "all" ? undefined : statusFilter,
      search: search || undefined
    });
    setTickets(result);
  };

  useEffect(() => {
    setIsLoading(true);
    void fetchTickets().finally(() => setIsLoading(false));
  }, [statusFilter, search]);

  useEffect(() => {
    const channel = subscribeToTickets(() => {
      void fetchTickets();
    });
    return () => {
      unsubscribeFromTickets(channel);
    };
  }, [statusFilter, search]);

  const sortedTickets = useMemo(
    () =>
      [...tickets].sort(
        (left, right) =>
          new Date(right.updated_at).getTime() - new Date(left.updated_at).getTime()
      ),
    [tickets]
  );

  const handleCreate = async (payload: CreateTicketPayload) => {
    await createTicket(payload);
    await fetchTickets();
  };

  return (
    <section className="stack">
      <div className="row spread align-center">
        <div>
          <h2>{t("Tickets", "Tickets")}</h2>
          <p>{t("Liste des tickets avec mise à jour en temps réel.", "Ticket list with realtime refresh.")}</p>
        </div>
        <CreateTicketDialog onCreate={handleCreate} />
      </div>

      <Card className="filters">
        <Input
          placeholder={t("Rechercher par titre ou client...", "Search title or customer...")}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <select
          className="input"
          value={statusFilter}
          onChange={(event) =>
            setStatusFilter(event.target.value as TicketStatus | "all")
          }
        >
          <option value="all">{t("Tous statuts", "All statuses")}</option>
          <option value="new">{t("Nouveau", "New")}</option>
          <option value="in_progress">{t("En cours", "In progress")}</option>
          <option value="blocked">{t("Bloqué", "Blocked")}</option>
          <option value="resolved">{t("Résolu", "Resolved")}</option>
        </select>
      </Card>

      {isLoading ? <p>{t("Chargement des tickets...", "Loading tickets...")}</p> : null}

      <div className="tickets-list">
        {sortedTickets.map((ticket) => (
          <Card key={ticket.id} className="ticket-row">
            <div>
              <h3>{ticket.title}</h3>
              <p>{ticket.customer_name}</p>
            </div>
            <TicketStatusBadge status={ticket.status} />
            <span className="ticket-priority">{ticket.priority}</span>
            <Button
              variant="secondary"
              onClick={() => navigate(`/tickets/${ticket.id}`)}
            >
              {t("Ouvrir", "Open")}
            </Button>
          </Card>
        ))}
      </div>
    </section>
  );
}
