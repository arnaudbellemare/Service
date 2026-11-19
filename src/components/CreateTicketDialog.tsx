import * as Dialog from "@radix-ui/react-dialog";
import * as Label from "@radix-ui/react-label";
import { useState, type FormEvent } from "react";
import { Button } from "./ui/Button";
import { Input } from "./ui/Input";
import { useLocale } from "../i18n/LocaleProvider";
import type { CreateTicketPayload } from "../services/ticketsService";
import type { TicketPriority } from "../types/supabase";

interface CreateTicketDialogProps {
  onCreate: (payload: CreateTicketPayload) => Promise<void>;
}

export function CreateTicketDialog({
  onCreate
}: CreateTicketDialogProps): JSX.Element {
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<CreateTicketPayload>({
    title: "",
    customer_name: "",
    description: "",
    priority: "medium",
    due_date: ""
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const setField = (key: keyof CreateTicketPayload, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    try {
      await onCreate({
        ...form,
        due_date: form.due_date || null,
        description: form.description || null
      });
      setForm({
        title: "",
        customer_name: "",
        description: "",
        priority: "medium",
        due_date: ""
      });
      setOpen(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button>{t("Créer Ticket", "Create Ticket")}</Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="dialog-content">
          <Dialog.Title className="dialog-title">{t("Nouveau Ticket", "New Service Ticket")}</Dialog.Title>
          <form onSubmit={handleSubmit} className="ticket-form">
            <div className="field">
              <Label.Root htmlFor="title">{t("Titre", "Title")}</Label.Root>
              <Input
                id="title"
                required
                value={form.title}
                onChange={(event) => setField("title", event.target.value)}
              />
            </div>
            <div className="field">
              <Label.Root htmlFor="customer_name">{t("Client", "Customer")}</Label.Root>
              <Input
                id="customer_name"
                required
                value={form.customer_name}
                onChange={(event) => setField("customer_name", event.target.value)}
              />
            </div>
            <div className="field">
              <Label.Root htmlFor="description">{t("Description", "Description")}</Label.Root>
              <Input
                id="description"
                value={form.description ?? ""}
                onChange={(event) => setField("description", event.target.value)}
              />
            </div>
            <div className="field">
              <Label.Root htmlFor="priority">{t("Priorité", "Priority")}</Label.Root>
              <select
                id="priority"
                className="input"
                value={form.priority ?? "medium"}
                onChange={(event) =>
                  setField("priority", event.target.value as TicketPriority)
                }
              >
                <option value="low">{t("Basse", "Low")}</option>
                <option value="medium">{t("Moyenne", "Medium")}</option>
                <option value="high">{t("Haute", "High")}</option>
                <option value="critical">{t("Critique", "Critical")}</option>
              </select>
            </div>
            <div className="field">
              <Label.Root htmlFor="due_date">{t("Date d'échéance", "Due Date")}</Label.Root>
              <Input
                id="due_date"
                type="date"
                value={form.due_date ?? ""}
                onChange={(event) => setField("due_date", event.target.value)}
              />
            </div>
            <div className="dialog-actions">
              <Dialog.Close asChild>
                <Button type="button" variant="ghost">
                  {t("Annuler", "Cancel")}
                </Button>
              </Dialog.Close>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? t("Enregistrement...", "Saving...") : t("Créer", "Create")}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
