import { useEffect, useMemo, useState, useRef, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Input } from "../components/ui/Input";
import { useCurrentUser } from "../auth/hooks";
import { UserGuideModal } from "../components/UserGuideModal";
import { useLocale } from "../i18n/LocaleProvider";
import { createTicket } from "../services/ticketsService";
import { listBookableAvailabilitySlots } from "../services/bookableAvailabilityService";
import { getCompanyParameters } from "../services/companyParametersService";
import { type CompanyParametersRecord } from "../services/companyParametersService";
import { type OwnerAvailabilitySlot } from "../services/shopCatalogService";
import { sendEmergencyAlert } from "../services/emailService";

function normalizeDateOnly(value: string): string {
  return value.slice(0, 10);
}

interface AvailabilitySelectionRow {
  id: string;
  slotId: string;
}

const categoryOptions = [
  "Plomberie",
  "Électricité",
  "Chauffage / Climatisation",
  "Nettoyage",
  "Sécurité",
  "Ascenseur",
  "Portes et fenêtres",
  "Autre"
];

export function ServiceRequestPage(): JSX.Element {
  const navigate = useNavigate();
  const { t, language } = useLocale();
  const user = useCurrentUser();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const clientPlaceholder = t("Veuillez choisir votre client / SDC", "Please select your client / SDC");
  const [selectedClient, setSelectedClient] = useState(clientPlaceholder);
  const [siteName, setSiteName] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("Montréal");
  const [postalCode, setPostalCode] = useState("H1A 1A1");
  const [isUrgent, setIsUrgent] = useState(false);
  const [availabilityRows, setAvailabilityRows] = useState<AvailabilitySelectionRow[]>([]);
  const [bookableSlots, setBookableSlots] = useState<OwnerAvailabilitySlot[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [description, setDescription] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [specialInstructions, setSpecialInstructions] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [leadTimeDays, setLeadTimeDays] = useState(1);
  const [companyParams, setCompanyParams] = useState<CompanyParametersRecord | null>(null);
  const [emergencyContext, setEmergencyContext] = useState<{
    isEmergency: boolean;
    weekend: boolean;
    message: string;
  } | null>(null);

  const [calendarSelectedDate, setCalendarSelectedDate] = useState<string>("");
  const [selectedTimeSlotId, setSelectedTimeSlotId] = useState<string>("");

  const categoryNote = useMemo(() => {
    if (selectedCategories.length >= 2) {
      return t("Maximum atteint (2 catégories).", "Maximum reached (2 categories).");
    }
    return null;
  }, [selectedCategories.length]);

  const minServiceDate = useMemo(() => {
    const now = new Date();
    now.setDate(now.getDate() + Math.max(leadTimeDays, 0));
    return now.toISOString().slice(0, 10);
  }, [leadTimeDays]);

  const slotsByDate = useMemo(() => {
    const map = new Map<string, OwnerAvailabilitySlot[]>();
    bookableSlots.forEach((slot) => {
      const date = normalizeDateOnly(slot.date);
      const list = map.get(date) ?? [];
      list.push(slot);
      map.set(date, list);
    });
    for (const list of map.values()) {
      list.sort((a, b) => a.startTime.localeCompare(b.startTime));
    }
    return map;
  }, [bookableSlots]);

  const calendarDates = useMemo(() => {
    const dates: string[] = [];
    for (let i = 0; i < 21; i += 1) {
      const cursor = new Date(`${minServiceDate}T00:00:00`);
      cursor.setDate(cursor.getDate() + i);
      dates.push(cursor.toISOString().slice(0, 10));
    }
    return dates;
  }, [minServiceDate]);

  useEffect(() => {
    if (calendarDates.length > 0) {
      setCalendarSelectedDate((prev) => prev || calendarDates[0]);
    }
  }, [calendarDates]);

  useEffect(() => {
    if (!calendarSelectedDate) {
      setSelectedTimeSlotId("");
      return;
    }
    const slotsForDay = slotsByDate.get(calendarSelectedDate) ?? [];
    if (!slotsForDay.some((slot) => slot.id === selectedTimeSlotId)) {
      setSelectedTimeSlotId(slotsForDay[0]?.id ?? "");
    }
  }, [calendarSelectedDate, slotsByDate, selectedTimeSlotId]);

  useEffect(() => {
    let cancelled = false;
    const loadParams = async (): Promise<void> => {
      try {
        const params = await getCompanyParameters();
        if (cancelled) return;
        setCompanyParams(params);
        setLeadTimeDays(Math.max(0, params.leadTimeDays));
      } catch {
        if (cancelled) return;
        setLeadTimeDays(1);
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
    if (!selectedTimeSlotId) return;
    if (availabilityRows.length >= 5) return;
    if (!bookableSlots.some((slot) => slot.id === selectedTimeSlotId)) return;

    setAvailabilityRows((prev) => {
      if (prev.some((entry) => entry.slotId === selectedTimeSlotId)) {
        return prev;
      }
      return [...prev, { id: crypto.randomUUID(), slotId: selectedTimeSlotId }];
    });
  };

  const removeAvailabilitySlot = (slotId: string) => {
    setAvailabilityRows((prev) => prev.filter((slot) => slot.id !== slotId));
  };

  const toggleCategory = (category: string) => {
    setSelectedCategories((prev) => {
      if (prev.includes(category)) {
        return prev.filter((item) => item !== category);
      }
      if (prev.length >= 2) {
        return prev;
      }
      return [...prev, category];
    });
  };

  const selectedSlots = useMemo(
    () =>
      availabilityRows
        .map((row) => bookableSlots.find((slot) => slot.id === row.slotId))
        .filter((slot): slot is OwnerAvailabilitySlot => Boolean(slot)),
    [availabilityRows, bookableSlots]
  );

  useEffect(() => {
    if (!companyParams || selectedSlots.length === 0) {
      setEmergencyContext(null);
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    const isEmergency = selectedSlots.some((slot) => normalizeDateOnly(slot.date) <= today);
    const weekend = selectedSlots.some((slot) => {
      const day = new Date(slot.date).getDay();
      return day === 0 || day === 6;
    });
    const rate = companyParams.overtimeHourlyRate.toFixed(2);
    const reminder = t("Merci de votre confiance ! Veuillez noter que les interventions le samedi entraînent des frais supplémentaires.", "Thank you for your trust! Please note that Saturday interventions incur additional fees.");
    const warningParts: string[] = [];
    if (isEmergency) {
      warningParts.push(
        t(
          "Choisir aujourd'hui déclenche une alerte d'urgence et un surcoût de {rate} $/h.",
          "Selecting today triggers an emergency alert and a {rate} $/h overtime fee."
        ).replace("{rate}", rate)
      );
    }
    if (weekend) {
      warningParts.push(reminder);
    }
    setEmergencyContext({
      isEmergency,
      weekend,
      message: warningParts.join(" ")
    });
  }, [selectedSlots, companyParams, t]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    setFeedback(null);
    try {
      const selectedSlots = availabilityRows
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

      const firstAvailableDate = selectedSlots[0]?.date ?? null;
      const pmPrepDeadline = firstAvailableDate
        ? new Date(`${firstAvailableDate}T00:00:00`)
        : null;
      if (pmPrepDeadline) {
        pmPrepDeadline.setDate(pmPrepDeadline.getDate() - 1);
      }
      const pmPrepDate = pmPrepDeadline ? pmPrepDeadline.toISOString().slice(0, 10) : null;
      const ticket = await createTicket({
        title: selectedCategories[0]
          ? `${selectedCategories[0]} - ${siteName}`
          : `Appel de service - ${siteName}`,
        customer_name: siteName || selectedClient,
        customer_email: user?.email ?? null,
        description: [
          `Adresse: ${address}`,
          `Ville: ${city}`,
          `Code postal: ${postalCode}`,
          `Urgence: ${isUrgent ? "Urgent" : "Non urgent"}`,
          `Disponibilités: ${selectedSlots
            .map((slot) => `${slot.date} (${slot.startTime}-${slot.endTime})`)
            .join(", ") || "Aucune"}`,
          `Date service visée: ${firstAvailableDate ?? "N/A"}`,
          `Date limite PM/compagnie (assignation/commande): ${pmPrepDate ?? "N/A"}`,
          `Catégories: ${selectedCategories.join(", ") || "Non spécifiées"}`,
          `Description: ${description}`,
          `Contact sur site: ${contactName || "N/A"} (${contactPhone || "N/A"})`,
          `Instructions: ${specialInstructions || "Aucune"}`
        ].join("\n"),
        priority: isUrgent ? "critical" : "medium",
        due_date: firstAvailableDate
      });
      if (emergencyContext?.isEmergency && companyParams?.serviceEmail) {
        try {
          await sendEmergencyAlert({
            companyEmail: companyParams.serviceEmail,
            companyName: companyParams.officeHoursDescription,
            clientName: siteName || selectedClient,
            ticketId: ticket.id,
            requestedDate: firstAvailableDate ?? new Date().toISOString().slice(0, 10),
            overtimeRate: companyParams.overtimeHourlyRate,
            weekend: emergencyContext.weekend,
            warning: emergencyContext.message
          });
        } catch (alertError) {
          console.warn("Emergency email failed", alertError);
        }
      }
      setFeedback("Ticket créé avec succès.");
      setTimeout(() => {
        navigate(`/tickets/${ticket.id}`);
      }, 400);
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Erreur inconnue.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="service-page stack">
      {/* Hero banner */}
      <div
        className="page-hero"
        style={{
          backgroundImage:
            "linear-gradient(180deg, rgba(8,20,28,0.35), rgba(8,20,28,0.7)), url(https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=1400&q=80)"
        }}
      >
        <Link to="/" className="page-hero-back">
          &#x2190; {t("Menu", "Menu")}
        </Link>
        <h2 className="page-hero-title">{t("Appel de Service", "Service Call")}</h2>
      </div>

      {/* Aide button */}
      <div className="page-aide-row">
        <button className="page-aide-btn" type="button" onClick={() => setGuideOpen(true)}>
          <span aria-hidden>&#x24D8;</span>
          {t("Aide", "Help")}
        </button>
      </div>

      <UserGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />

      {/* Client / SDC selector */}
      <div className="service-top-controls">
        <button className="new-client-btn" type="button">
          + {t("Nouveau client / SDC", "New client / SDC")}
        </button>
        <div className="select-wrapper">
          <select
            className="input service-client-select"
            value={selectedClient}
            onChange={(event) => {
              setSelectedClient(event.target.value);
              if (event.target.value !== clientPlaceholder) {
                setSiteName(event.target.value);
              }
            }}
          >
            <option>{clientPlaceholder}</option>
            <option>SDC Enticy</option>
            <option>SDC Mackay</option>
            <option>Gestion Velora</option>
          </select>
          <span className="select-chevron" aria-hidden>&#x25BC;</span>
        </div>
      </div>

      <form className="service-form stack" onSubmit={handleSubmit}>
        {/* Informations du site */}
        <Card className="stack">
          <h3 className="card-title-with-icon">
            <span className="card-icon" aria-hidden>&#x24D8;</span>
            {t("Informations du site", "Site Information")}
          </h3>
          <div className="service-grid-2">
            <div className="field">
              <label htmlFor="site-name" className="label-with-icon">
                <span className="label-icon" aria-hidden>&#x1F464;</span>
                {t("Nom du client / Nom du SDC", "Client name / SDC name")} *
              </label>
              <Input
                id="site-name"
                required
                placeholder={t("Jean Tremblay ou Nom du SDC", "John Smith or SDC name")}
                value={siteName}
                onChange={(event) => setSiteName(event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="site-address" className="label-with-icon">
                <span className="label-icon" aria-hidden>&#x24C4;</span>
                {t("Adresse", "Address")} *
              </label>
              <Input
                id="site-address"
                required
                placeholder={t("123 Rue Principale", "123 Main Street")}
                value={address}
                onChange={(event) => setAddress(event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="site-city">{t("Ville", "City")}</label>
              <div className="select-wrapper">
                <select
                  id="site-city"
                  className="input"
                  value={city}
                  onChange={(event) => setCity(event.target.value)}
                >
                  <option>Montréal</option>
                  <option>Laval</option>
                  <option>Longueuil</option>
                  <option>Québec</option>
                  <option>Gatineau</option>
                  <option>Sherbrooke</option>
                  <option>Trois-Rivières</option>
                </select>
                <span className="select-chevron" aria-hidden>&#x25BC;</span>
              </div>
            </div>
            <div className="field">
              <label htmlFor="site-postal">{t("Code postal", "Postal code")} *</label>
              <Input
                id="site-postal"
                required
                placeholder={t("H1A 1A1", "A1A 1A1")}
                value={postalCode}
                onChange={(event) => setPostalCode(event.target.value)}
              />
            </div>
          </div>
        </Card>

        {/* Information sur le service */}
        <Card className="stack">
          <h3 className="card-title-with-icon">
            <span className="card-icon" aria-hidden>&#x24D8;</span>
            {t("Information sur le service", "Service Information")}
          </h3>
          <div className="service-two-col">
            {/* Urgence column */}
            <div className="stack">
              <strong>{t("Urgence", "Urgency")}</strong>
              <p className="muted" style={{ marginBottom: "0.3rem" }}>{t("Service urgent?", "Urgent service?")}</p>
              <div className="slider-toggle">
                <span className={!isUrgent ? "slider-toggle-label is-active" : "slider-toggle-label"}>
                  {t("Non urgent", "Not urgent")}
                </span>
                <button
                  className={isUrgent ? "slider-toggle-track is-on" : "slider-toggle-track"}
                  type="button"
                  role="switch"
                  aria-checked={isUrgent}
                  onClick={() => setIsUrgent(!isUrgent)}
                >
                  <span className="slider-toggle-thumb" />
                </button>
                <span className={isUrgent ? "slider-toggle-label is-active" : "slider-toggle-label"}>
                  {t("Urgent", "Urgent")}
                </span>
              </div>
              {!isUrgent && (
                <div className="info-banner info-banner-blue">
                  <span className="info-banner-icon" aria-hidden>&#x24D8;</span>
                  <span>{t("Si ce n'est pas une urgence, veuillez indiquer vos dates préférées", "If not urgent, please indicate your preferred dates")}</span>
                  <span className="info-banner-chevron" aria-hidden>&#x2192;</span>
                </div>
              )}
            </div>

            {/* Disponibilités column */}
            <div className="stack">
              <div className="info-banner info-banner-blue info-banner-compact">
                {t("Fournissez le maximum de disponibilités. Ça nous aidera à mieux planifier.", "Provide as many availabilities as possible. It will help us plan better.")}
              </div>
              <div className="row spread align-center">
                <strong className="label-with-icon">
                  <span className="label-icon" aria-hidden>&#x24D8;</span>
                  {t("Quelles sont vos meilleures disponibilités ?", "What are your best availabilities?")} *
                </strong>
                <button
                  className="add-btn"
                  type="button"
                  onClick={addAvailabilitySlot}
                  disabled={availabilityRows.length >= 5 || bookableSlots.length === 0}
                >
                  + {t("Ajouter", "Add")}
                </button>
              </div>
            <div className="availability-calendar">
              <div className="calendar-grid">
                {calendarDates.map((date) => {
                  const hasSlots = slotsByDate.has(date);
                  const label = new Date(date).toLocaleDateString(language === "fr" ? "fr-CA" : "en-CA", {
                    weekday: "short",
                    day: "numeric",
                    month: "short"
                  });
                  return (
                    <button
                      key={date}
                      type="button"
                      className={`calendar-cell ${calendarSelectedDate === date ? "is-selected" : ""} ${hasSlots ? "" : "is-disabled"}`}
                      onClick={() => (hasSlots ? setCalendarSelectedDate(date) : undefined)}
                      disabled={!hasSlots}
                    >
                      <span>{label}</span>
                      <small>{hasSlots ? t("Disponible", "Available") : t("Complet", "Booked")}</small>
                    </button>
                  );
                })}
              </div>
              <div className="time-dropdown">
                <select
                  className="input"
                  value={selectedTimeSlotId}
                  onChange={(event) => setSelectedTimeSlotId(event.target.value)}
                >
                  <option value="">{t("Choisir un créneau", "Choose a time slot")}</option>
                  {slotsByDate.get(calendarSelectedDate ?? "")?.map((slot) => (
                    <option key={slot.id} value={slot.id}>
                      {`${slot.startTime}-${slot.endTime}${slot.note ? ` · ${slot.note}` : ""}`}
                    </option>
                  ))}
                </select>
                <Button
                  variant="ghost"
                  onClick={addAvailabilitySlot}
                  disabled={!selectedTimeSlotId || bookableSlots.length === 0}
                >
                  {t("Ajouter", "Add")}
                </Button>
              </div>
              <p className="muted availability-hint">
                {t(
                  "Choisissez seulement les créneaux disponibles pour les techniciens. Le calendrier reflète les affectations en temps réel.",
                  "Choose only technician-free slots. The calendar reflects current assignments."
                )}
              </p>
              {availabilityRows.length > 0 && (
                <div className="selected-slots">
                  {availabilityRows.map((row) => {
                    const slot = bookableSlots.find((item) => item.id === row.slotId);
                    if (!slot) {
                      return null;
                    }
                    return (
                      <div key={row.id} className="selected-slot">
                        <span>{`${slot.date} · ${slot.startTime}-${slot.endTime}`}</span>
                        <Button variant="ghost" onClick={() => removeAvailabilitySlot(row.id)}>
                          ×
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            {emergencyContext?.message ? (
              <p className="overtime-warning">{emergencyContext.message}</p>
            ) : null}
          </div>
          </div>
        </Card>

        {/* Catégorie(s) de service & description */}
        <Card className="stack">
          <div className="field">
            <label>{t("Catégorie(s) de service", "Service category(ies)")} <span className="card-optional">({t("max.", "max.")} 2)</span></label>
            <div className="select-wrapper">
              <input
                className="input"
                readOnly
                value={selectedCategories.join(", ") || t("Sélectionnez les catégories\u2026", "Select categories\u2026")}
                onClick={() => {}}
              />
              <span className="select-chevron" aria-hidden>&#x25BC;</span>
            </div>
          </div>
          <div className="category-grid">
            {categoryOptions.map((category) => {
              const selected = selectedCategories.includes(category);
              return (
                <button
                  key={category}
                  type="button"
                  className={selected ? "category-pill is-active" : "category-pill"}
                  onClick={() => toggleCategory(category)}
                >
                  {category}
                </button>
              );
            })}
          </div>
          {categoryNote ? <p className="muted">{categoryNote}</p> : null}

          <div className="field">
            <label htmlFor="problem-description" className="label-with-icon">
              <span className="label-icon" aria-hidden>&#x1F4CB;</span>
              {t("Description du problème", "Problem description")} *
            </label>
            <textarea
              id="problem-description"
              className="input"
              required
              rows={6}
              placeholder={t("Décrivez le problème en détail\u2026", "Describe the problem in detail\u2026")}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </div>

          <div className="service-media-row">
            <button className="dictation-btn" type="button">
              <span className="dictation-icon" aria-hidden>&#x1F399;</span>
              {t("Touchez ici pour dicter", "Tap here to dictate")}
            </button>
            <span className="service-media-sep">&middot; {t("Joindre des fichiers pour mieux expliquer le problème:", "Attach files to better explain the problem:")}</span>
            <button
              className="media-icon-btn"
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label={t("Ajouter une photo", "Add a photo")}
            >
              &#x1F4F7;
            </button>
            <button
              className="media-icon-btn"
              type="button"
              onClick={() => videoInputRef.current?.click()}
              aria-label={t("Ajouter une vidéo", "Add a video")}
            >
              &#x1F3A5; <small>max 40s</small>
            </button>
            <input ref={fileInputRef} type="file" accept="image/*" multiple hidden />
            <input ref={videoInputRef} type="file" accept="video/*" hidden />
          </div>
          <p className="muted" style={{ fontSize: "0.82rem" }}>
            {t("Les fichiers ne doivent pas dépasser 100 Mo (approximativement 40 secondes de vidéo).", "Files must not exceed 100 MB (approximately 40 seconds of video).")}
          </p>
        </Card>

        {/* Informations supplémentaires (optionnel) */}
        <Card className="stack">
          <h3 className="card-title-with-icon">
            <span className="card-icon" aria-hidden>&#x24D8;</span>
            {t("Informations supplémentaires", "Additional Information")} <span className="card-optional">({t("optionnel", "optional")})</span>
          </h3>
          <div className="stack">
            <p className="muted"><strong>{t("Contact sur site", "On-site contact")}</strong></p>
            <p className="muted" style={{ fontSize: "0.82rem", marginTop: "-0.5rem" }}>
              {t("Personne responsable sur les lieux à contacter", "Person responsible on site to contact")}
            </p>
            <div className="service-grid-2">
              <div className="field">
                <Input
                  id="contact-name"
                  placeholder={t("Nom", "Name")}
                  value={contactName}
                  onChange={(event) => setContactName(event.target.value)}
                />
              </div>
              <div className="field">
                <div className="input-with-icon">
                  <span className="input-icon" aria-hidden>&#x1F4DE;</span>
                  <input
                    className="input input-has-icon"
                    id="contact-phone"
                    placeholder={t("514-555-0000", "514-555-0000")}
                    value={contactPhone}
                    onChange={(event) => setContactPhone(event.target.value)}
                  />
                </div>
              </div>
            </div>
          </div>
          <div className="field">
            <label htmlFor="special-instructions">
              {t("Instructions spéciales (code lockbox, intercom, etc.)", "Special instructions (lockbox code, intercom, etc.)")}
            </label>
            <textarea
              id="special-instructions"
              className="input"
              rows={4}
              placeholder={t("Code lockbox, intercom, instructions d'accès\u2026", "Lockbox code, intercom, access instructions\u2026")}
              value={specialInstructions}
              onChange={(event) => setSpecialInstructions(event.target.value)}
            />
          </div>
        </Card>

        {feedback ? <p className="feedback-ok">{feedback}</p> : null}

        <button className="create-ticket-btn" type="submit" disabled={isSubmitting}>
          <span aria-hidden>&#x2708;</span>
          {isSubmitting ? t("Création...", "Creating...") : t("Créer le ticket", "Create ticket")}
        </button>
      </form>
    </section>
  );
}
