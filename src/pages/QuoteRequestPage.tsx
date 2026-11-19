import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Input } from "../components/ui/Input";
import { useCurrentUser } from "../auth/hooks";
import { useLocale } from "../i18n/LocaleProvider";
import { createTicket } from "../services/ticketsService";
import { listBookableAvailabilitySlots } from "../services/bookableAvailabilityService";
import { getCompanyParameters } from "../services/companyParametersService";
import { type OwnerAvailabilitySlot } from "../services/shopCatalogService";

interface AvailabilitySlot {
  id: string;
  slotId: string;
}

export function QuoteRequestPage(): JSX.Element {
  const navigate = useNavigate();
  const { t } = useLocale();
  const user = useCurrentUser();
  const [siteName, setSiteName] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("Montréal");
  const [postalCode, setPostalCode] = useState("H1A 1A1");

  const [isUrgent, setIsUrgent] = useState(false);
  const [availability, setAvailability] = useState<AvailabilitySlot[]>([]);
  const [bookableSlots, setBookableSlots] = useState<OwnerAvailabilitySlot[]>([]);
  const [leadTimeDays, setLeadTimeDays] = useState(1);

  const [projectDescription, setProjectDescription] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [specialInstructions, setSpecialInstructions] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const minServiceDate = useMemo(() => {
    const now = new Date();
    now.setDate(now.getDate() + Math.max(leadTimeDays, 0));
    return now.toISOString().slice(0, 10);
  }, [leadTimeDays]);

  useEffect(() => {
    let cancelled = false;
    const loadParams = async (): Promise<void> => {
      try {
        const params = await getCompanyParameters();
        if (cancelled) return;
        setLeadTimeDays(Math.max(0, params.leadTimeDays));
      } catch {
        if (!cancelled) {
          setLeadTimeDays(1);
        }
      }
    };
    void loadParams();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadBookableSlots = async (): Promise<void> => {
      try {
        const slots = await listBookableAvailabilitySlots(minServiceDate);
        if (cancelled) return;
        const filtered = slots
          .filter((slot) => slot.isAvailable && slot.date >= minServiceDate)
          .sort((a, b) =>
            `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)
          );
        setBookableSlots(filtered);
      } catch {
        if (!cancelled) {
          setBookableSlots([]);
        }
      }
    };
    void loadBookableSlots();
    return () => {
      cancelled = true;
    };
  }, [minServiceDate]);

  const addAvailabilitySlot = () => {
    if (bookableSlots.length === 0) {
      return;
    }
    setAvailability((prev) => {
      if (prev.length >= 3) {
        return prev;
      }
      return [...prev, { id: crypto.randomUUID(), slotId: "" }];
    });
  };

  const updateAvailabilitySlot = (
    slotId: string,
    patch: Partial<AvailabilitySlot>
  ) => {
    setAvailability((prev) =>
      prev.map((slot) => (slot.id === slotId ? { ...slot, ...patch } : slot))
    );
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    setFeedback(null);

    try {
      const selectedSlots = availability
        .map((row) => bookableSlots.find((slot) => slot.id === row.slotId))
        .filter((slot): slot is OwnerAvailabilitySlot => Boolean(slot));

      if (selectedSlots.length === 0) {
        setFeedback(
          t(
            "Selectionnez au moins un creneau disponible a partir de demain.",
            "Select at least one available slot starting tomorrow."
          )
        );
        setIsSubmitting(false);
        return;
      }

      const firstDate = selectedSlots[0]?.date ?? null;
      const pmPrepDeadline = firstDate ? new Date(`${firstDate}T00:00:00`) : null;
      if (pmPrepDeadline) {
        pmPrepDeadline.setDate(pmPrepDeadline.getDate() - 1);
      }
      const pmPrepDate = pmPrepDeadline ? pmPrepDeadline.toISOString().slice(0, 10) : null;
      const ticket = await createTicket({
        title: `Soumission - ${siteName || "Projet"}`,
        customer_name: siteName || "Client non spécifié",
        customer_email: user?.email ?? null,
        description: [
          `Type: Demande de soumission`,
          `Adresse: ${address}`,
          `Ville: ${city}`,
          `Code postal: ${postalCode}`,
          `Soumission urgente: ${isUrgent ? "Oui" : "Non"}`,
          `Disponibilités: ${selectedSlots
            .map((slot) => `${slot.date} (${slot.startTime}-${slot.endTime})`)
            .join(", ") || "Aucune"}`,
          `Date visite visée: ${firstDate ?? "N/A"}`,
          `Date limite PM/compagnie (assignation/commande): ${pmPrepDate ?? "N/A"}`,
          `Description du projet: ${projectDescription}`,
          `Personne à contacter: ${contactName || "N/A"} (${contactPhone || "N/A"})`,
          `Instructions spéciales: ${specialInstructions || "Aucune"}`
        ].join("\n"),
        priority: isUrgent ? "high" : "medium",
        due_date: firstDate
      });

      setFeedback(t("Demande de soumission envoyée.", "Quote request sent."));
      setTimeout(() => navigate(`/tickets/${ticket.id}`), 400);
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : t("Erreur inconnue.", "Unknown error."));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="quote-page stack">
      <form className="quote-form stack" onSubmit={handleSubmit}>
        <Card className="stack">
          <h3>{t("Informations du site", "Site Information")}</h3>
          <div className="service-grid-2">
            <div className="field">
              <label htmlFor="quote-site-name">{t("Nom du client / Nom du SDC", "Client name / SDC name")} *</label>
              <Input
                id="quote-site-name"
                required
                value={siteName}
                onChange={(event) => setSiteName(event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="quote-address">{t("Adresse", "Address")} *</label>
              <Input
                id="quote-address"
                required
                value={address}
                onChange={(event) => setAddress(event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="quote-city">{t("Ville", "City")}</label>
              <Input
                id="quote-city"
                value={city}
                onChange={(event) => setCity(event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="quote-postal-code">{t("Code postal", "Postal code")} *</label>
              <Input
                id="quote-postal-code"
                required
                value={postalCode}
                onChange={(event) => setPostalCode(event.target.value)}
              />
            </div>
          </div>
        </Card>

        <Card className="stack">
          <h3>{t("Information sur le projet", "Project Information")}</h3>
          <div className="urgency-switch">
            <button
              type="button"
              className={!isUrgent ? "is-active" : ""}
              onClick={() => setIsUrgent(false)}
            >
              {t("Non urgent", "Not urgent")}
            </button>
            <button
              type="button"
              className={isUrgent ? "is-active" : ""}
              onClick={() => setIsUrgent(true)}
            >
              {t("Soumission urgente", "Urgent quote")}
            </button>
          </div>

          {isUrgent ? (
            <p className="quote-warning-banner">
              Soumission urgente: des frais supplémentaires peuvent s’appliquer.
            </p>
          ) : (
            <p className="quote-info-banner">
              Merci d’indiquer vos dates préférées si la demande n’est pas urgente.
            </p>
          )}

          <div className="availability-box">
            <div className="row spread align-center">
              <div>
                <strong>{t("Quelles sont vos meilleures disponibilités ?", "What are your best availabilities?")} *</strong>
                <p className="muted">
                  {bookableSlots.length === 0
                    ? t(
                        "Aucun creneau disponible a partir de demain. Le gestionnaire doit publier des disponibilites.",
                        "No available slots starting tomorrow. Manager must publish availability."
                      )
                    : t(
                        "Ajoutez 2 a 3 creneaux disponibles pour faciliter la planification de la visite.",
                        "Add 2 to 3 available slots to facilitate visit planning."
                      )}
                </p>
              </div>
              <Button
                type="button"
                onClick={addAvailabilitySlot}
                disabled={availability.length >= 3 || bookableSlots.length === 0}
              >
                {t("Ajouter", "Add")}
              </Button>
            </div>
            <div className="stack">
              {availability.map((slot) => (
                <div className="availability-row" key={slot.id}>
                  <select
                    className="input"
                    value={slot.slotId}
                    onChange={(event) =>
                      updateAvailabilitySlot(slot.id, {
                        slotId: event.target.value
                      })
                    }
                  >
                    <option value="">{t("Choisir un creneau", "Choose a slot")}</option>
                    {bookableSlots.map((bookable) => (
                      <option key={bookable.id} value={bookable.id}>
                        {`${bookable.date} · ${bookable.startTime}-${bookable.endTime}${bookable.note ? ` · ${bookable.note}` : ""}`}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>
        </Card>

        <Card className="stack">
          <div className="field">
            <label htmlFor="quote-description">{t("Description du projet", "Project description")} *</label>
            <textarea
              id="quote-description"
              className="input"
              required
              rows={8}
              placeholder={t("Décrivez le projet en détail: type de travaux, matériaux souhaités, contraintes, accès, etc.", "Describe the project in detail: type of work, desired materials, constraints, access, etc.")}
              value={projectDescription}
              onChange={(event) => setProjectDescription(event.target.value)}
            />
          </div>
        </Card>

        <Card className="stack">
          <h3>Informations supplémentaires (optionnel)</h3>
          <div className="service-grid-2">
            <div className="field">
              <label htmlFor="quote-contact-name">
                Personne à contacter pour la soumission
              </label>
              <Input
                id="quote-contact-name"
                value={contactName}
                onChange={(event) => setContactName(event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="quote-contact-phone">Téléphone</label>
              <Input
                id="quote-contact-phone"
                placeholder="+1-514-XXX-XXXX"
                value={contactPhone}
                onChange={(event) => setContactPhone(event.target.value)}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="quote-special-instructions">Instructions spéciales</label>
            <textarea
              id="quote-special-instructions"
              className="input"
              rows={5}
              placeholder="Code d’accès, intercom, détails particuliers..."
              value={specialInstructions}
              onChange={(event) => setSpecialInstructions(event.target.value)}
            />
          </div>
        </Card>

        {feedback ? (
          <p className={feedback.includes("envoyée") ? "feedback-ok" : "feedback-error"}>
            {feedback}
          </p>
        ) : null}

        <button className="create-ticket-btn" type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Envoi..." : "Demander une soumission"}
        </button>
      </form>
    </section>
  );
}
