import { useLocale } from "../i18n/LocaleProvider";
import type { TicketStatus } from "../types/supabase";

const useStatusLabels = (t: (fr: string, en: string) => string): Record<TicketStatus, string> => ({
  new: t("Nouveau", "New"),
  in_progress: t("En cours", "In Progress"),
  blocked: t("Bloqué", "Blocked"),
  resolved: t("Résolu", "Resolved")
});

export function TicketStatusBadge({ status }: { status: TicketStatus }): JSX.Element {
  const { t } = useLocale();
  const labels = useStatusLabels(t);
  
  return (
    <span className={`ticket-status ticket-status-${status}`}>
      {labels[status]}
    </span>
  );
}
