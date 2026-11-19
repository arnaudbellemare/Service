import { useEffect, useMemo, useState, useRef, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Input } from "../components/ui/Input";
import { UserGuideModal } from "../components/UserGuideModal";
import { useLocale } from "../i18n/LocaleProvider";
import { createTicket } from "../services/ticketsService";
import { useCurrentUser } from "../auth/hooks";
import { listBookableAvailabilitySlots } from "../services/bookableAvailabilityService";
import { getCompanyParameters } from "../services/companyParametersService";
import { type OwnerAvailabilitySlot } from "../services/shopCatalogService";

type DeliveryMode = "bureau" | "client";

interface ProductLine {
  id: string;
  description: string;
  quantity: number;
}

interface AddressEntry {
  id: string;
  label: string;
  address: string;
  city: string;
  postalCode: string;
}

interface AvailabilitySlot {
  id: string;
  slotId: string;
}

export function OrdersPage(): JSX.Element {
  const navigate = useNavigate();
  const { t } = useLocale();
  const user = useCurrentUser();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const clientPlaceholder = t("Veuillez choisir votre client / SDC", "Please select your client / SDC");
  const [selectedClient, setSelectedClient] = useState(clientPlaceholder);
  const [guideOpen, setGuideOpen] = useState(false);
  const [productDraft, setProductDraft] = useState("");
  const [quantityDraft, setQuantityDraft] = useState(10);
  const [productLines, setProductLines] = useState<ProductLine[]>([]);

  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>("bureau");
  const [officeAddresses, setOfficeAddresses] = useState<AddressEntry[]>([
    {
      id: crypto.randomUUID(),
      label: t("Bureau principal", "Main office"),
      address: "",
      city: "Montréal",
      postalCode: "H2X 1Y4"
    }
  ]);

  const [clientName, setClientName] = useState("");
  const [clientAddress, setClientAddress] = useState("");
  const [clientCity, setClientCity] = useState("Montréal");
  const [clientPostalCode, setClientPostalCode] = useState("H1A 1A1");

  const [isUrgent, setIsUrgent] = useState(false);
  const [availability, setAvailability] = useState<AvailabilitySlot[]>([]);
  const [bookableSlots, setBookableSlots] = useState<OwnerAvailabilitySlot[]>([]);
  const [leadTimeDays, setLeadTimeDays] = useState(1);

  const [receiverName, setReceiverName] = useState("");
  const [receiverPhone, setReceiverPhone] = useState("");
  const [specialInstructions, setSpecialInstructions] = useState("");

  const [feedback, setFeedback] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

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

  const addProductLine = () => {
    const text = productDraft.trim();
    if (!text) return;
    setProductLines((prev) => [
      ...prev,
      { id: crypto.randomUUID(), description: text, quantity: quantityDraft }
    ]);
    setProductDraft("");
  };

  const removeProductLine = (lineId: string) => {
    setProductLines((prev) => prev.filter((line) => line.id !== lineId));
  };

  const addOfficeAddress = () => {
    setOfficeAddresses((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        label: t("Adresse secondaire", "Secondary address"),
        address: "",
        city: "Montréal",
        postalCode: ""
      }
    ]);
  };

  const updateOfficeAddress = (id: string, patch: Partial<AddressEntry>) => {
    setOfficeAddresses((prev) =>
      prev.map((entry) => (entry.id === id ? { ...entry, ...patch } : entry))
    );
  };

  const addAvailabilitySlot = () => {
    if (bookableSlots.length === 0) return;
    if (availability.length >= 5) return;
    setAvailability((prev) => [
      ...prev,
      { id: crypto.randomUUID(), slotId: "" }
    ]);
  };

  const removeAvailabilitySlot = (id: string) => {
    setAvailability((prev) => prev.filter((slot) => slot.id !== id));
  };

  const updateAvailabilitySlot = (
    id: string,
    patch: Partial<AvailabilitySlot>
  ) => {
    setAvailability((prev) =>
      prev.map((slot) => (slot.id === id ? { ...slot, ...patch } : slot))
    );
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>, payNow: boolean) => {
    event.preventDefault();
    if (productLines.length === 0) {
      setFeedback(t("Ajoutez au moins un produit à la commande.", "Add at least one product to the order."));
      return;
    }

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
      const activeAddress =
        deliveryMode === "bureau"
          ? officeAddresses[0]
          : {
              label: t("Adresse client", "Customer address"),
              address: clientAddress,
              city: clientCity,
              postalCode: clientPostalCode
            };

      const orderTicket = await createTicket({
        title: `${t("Commande", "Order")} - ${clientName || selectedClient || t("Client", "Customer")}`,
        customer_name: clientName || selectedClient || t("Client non spécifié", "Customer not specified"),
        customer_email: user?.email ?? null,
        description: [
          `Type: Commande`,
          `Paiement: ${payNow ? "Paiement immédiat" : "Payer plus tard"}`,
          `Livraison: ${deliveryMode === "bureau" ? "Livrer au bureau" : "Livrer chez le client"}`,
          `Adresse livraison: ${activeAddress?.label ?? "N/A"} - ${
            activeAddress?.address ?? ""
          }, ${activeAddress?.city ?? ""}, ${activeAddress?.postalCode ?? ""}`,
          `Urgence: ${isUrgent ? "Urgent" : "Non urgent"}`,
          `Disponibilités: ${selectedSlots
            .map((slot) => `${slot.date} (${slot.startTime}-${slot.endTime})`)
            .join(", ") || "Aucune"}`,
          `Date service/livraison visée: ${firstDate ?? "N/A"}`,
          `Date limite PM/compagnie (assignation/commande): ${pmPrepDate ?? "N/A"}`,
          `Contact de réception: ${receiverName || "N/A"} (${receiverPhone || "N/A"})`,
          `Instructions: ${specialInstructions || "Aucune"}`,
          `Produits:\n${productLines
            .map((line) => `- ${line.quantity} x ${line.description}`)
            .join("\n")}`
        ].join("\n"),
        priority: isUrgent ? "high" : "medium",
        due_date: firstDate
      });

      setFeedback(t("Commande créée avec succès.", "Order created successfully."));
      setTimeout(() => navigate(`/tickets/${orderTicket.id}`), 450);
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : t("Erreur inconnue.", "Unknown error."));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="orders-page stack">
      {/* Hero banner */}
      <div
        className="page-hero"
        style={{
          backgroundImage:
            "linear-gradient(180deg, rgba(8,20,28,0.35), rgba(8,20,28,0.7)), url(https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=1400&q=80)"
        }}
      >
        <Link to="/" className="page-hero-back">
          &#x2190; {t("Menu", "Menu")}
        </Link>
        <h2 className="page-hero-title">{t("Commandes", "Orders")}</h2>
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
                setClientName(event.target.value);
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

      <form className="orders-layout" onSubmit={(e) => handleSubmit(e, false)}>
        {/* Informations du client */}
        <Card className="stack">
          <h3 className="card-title-with-icon">
            <span className="card-icon" aria-hidden>&#x1F4CD;</span>
            {t("Informations du client", "Customer Information")}
          </h3>
          <div className="service-grid-2">
            <div className="field">
              <label>{t("Nom du client / Nom du SDC", "Client name / SDC name")} *</label>
              <Input
                required
                placeholder={t("Jean Tremblay ou Nom du SDC", "John Smith or SDC name")}
                value={clientName}
                onChange={(event) => setClientName(event.target.value)}
              />
            </div>
            <div className="field">
              <label>{t("Adresse", "Address")} *</label>
              <Input
                required
                placeholder={t("123 Rue Principale", "123 Main Street")}
                value={clientAddress}
                onChange={(event) => setClientAddress(event.target.value)}
              />
            </div>
            <div className="field">
              <label>{t("Ville", "City")}</label>
              <div className="select-wrapper">
                <select
                  className="input"
                  value={clientCity}
                  onChange={(event) => setClientCity(event.target.value)}
                >
                  <option>Montréal</option>
                  <option>Laval</option>
                  <option>Longueuil</option>
                  <option>Québec</option>
                </select>
                <span className="select-chevron" aria-hidden>&#x25BC;</span>
              </div>
            </div>
            <div className="field">
              <label>{t("Code postal", "Postal code")} *</label>
              <Input
                required
                placeholder={t("H1A 1A1", "A1A 1A1")}
                value={clientPostalCode}
                onChange={(event) => setClientPostalCode(event.target.value)}
              />
            </div>
          </div>
        </Card>

        {/* Information sur la commande */}
        <Card className="stack">
          <h3 className="card-title-with-icon">
            <span className="card-icon" aria-hidden>&#x24D8;</span>
            {t("Information sur la commande", "Order Information")}
          </h3>
          <div className="service-two-col">
            {/* Urgence column */}
            <div className="stack">
              <label className="label-with-icon">
                <span className="label-icon" aria-hidden>&#x26A0;</span>
                {t("Urgence", "Urgency")}
              </label>
              <label className="slider-toggle">
                <span className={isUrgent ? "muted" : ""}>{t("Non urgent", "Not urgent")}</span>
                <button
                  type="button"
                  className={`slider-toggle-track${isUrgent ? " is-on" : ""}`}
                  role="switch"
                  aria-checked={isUrgent}
                  onClick={() => setIsUrgent(!isUrgent)}
                >
                  <span className="slider-toggle-thumb" />
                </button>
                <span className={isUrgent ? "urgent-label" : "muted"}>{t("Urgent", "Urgent")}</span>
              </label>
              <div className="info-banner info-banner-blue">
                <span className="info-banner-icon" aria-hidden>&#x2139;</span>
                <span>
                  {isUrgent
                    ? t("Commande prioritaire. Traitement accéléré.", "Priority order. Expedited processing.")
                    : t("Si ce n'est pas urgent, veuillez sélectionner des dates de livraison", "If not urgent, please select delivery dates")}
                </span>
                <span className="info-banner-chevron" aria-hidden>&#x203A;</span>
              </div>
            </div>

            {/* Disponibilités column */}
            <div className="stack">
              <div className="info-banner info-banner-blue info-banner-compact">
                {t("Fournissez le plus de disponibilités. Ça nous aide à mieux planifier.", "Provide as many availabilities as possible. It helps us plan better.")}
              </div>
              <div className="row spread align-center">
                <strong>{t("Quelles sont vos meilleures disponibilités ?", "What are your best availabilities?")} *</strong>
                <button
                  className="add-btn"
                  type="button"
                  onClick={addAvailabilitySlot}
                  disabled={availability.length >= 5 || bookableSlots.length === 0}
                >
                  + {t("Ajouter", "Add")}
                </button>
              </div>
              <div className="availability-box">
                {availability.length === 0 ? (
                  <div
                    className="availability-empty"
                    onClick={addAvailabilitySlot}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => { if (e.key === "Enter") addAvailabilitySlot(); }}
                  >
                    <p>{t("Cliquez pour ajouter vos disponibilités (min 2, max 5)", "Click to add your availabilities (min 2, max 5)")}</p>
                    <p className="availability-empty-hint">
                      {bookableSlots.length === 0
                        ? t(
                            "Aucun creneau disponible a partir de demain. Le gestionnaire doit d'abord ouvrir des disponibilites.",
                            "No available slots starting tomorrow. Manager must open availability first."
                          )
                        : t(
                            "Choisissez uniquement des creneaux libres de l'equipe technique.",
                            "Choose only technician-free slots."
                          )}
                    </p>
                  </div>
                ) : (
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
                        <button
                          className="availability-remove"
                          type="button"
                          onClick={() => removeAvailabilitySlot(slot.id)}
                          aria-label={t("Retirer", "Remove")}
                        >
                          &#x2715;
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </Card>

        {/* Boutique + Product description */}
        <div className="orders-products-layout">
          <Card
            className="orders-shop-tile"
            onClick={() => navigate("/boutique")}
            role="button"
            tabIndex={0}
          >
            <span className="shop-tile-icon" aria-hidden>&#x1F3EA;</span>
            <strong>{t("Parcourir la boutique", "Browse the shop")}</strong>
            <p className="muted">{t("Sélectionnez vos produits", "Select your products")}</p>
          </Card>

          <Card className="stack">
            <div className="yellow-info-banner">
              {t("Vous n'avez pas trouvé le produit dans notre boutique? Décrivez-nous le produit, donnez-nous plus d'informations (modèle, spécifications) et on fera la commande pour vous. Sous peu, on va avoir une réponse.", "Didn't find the product in our shop? Describe the product to us, give us more information (model, specifications) and we'll place the order for you. Soon, we'll have a response.")}
            </div>

            <div className="orders-add-row">
              <div className="stack" style={{ gap: "0.35rem" }}>
                <label>{t("Description du produit / Modèle", "Product description / Model")}</label>
                <textarea
                  className="input"
                  rows={5}
                  placeholder={t("Décrivez le produit (modèle, spécifications\u2026)", "Describe the product (model, specifications\u2026)")}
                  value={productDraft}
                  onChange={(event) => setProductDraft(event.target.value)}
                />
              </div>
              <div className="orders-add-side stack">
                <label htmlFor="quantity-select">{t("Quantité", "Quantity")}</label>
                <select
                  id="quantity-select"
                  className="input"
                  value={quantityDraft}
                  onChange={(event) => setQuantityDraft(Number(event.target.value))}
                >
                  {Array.from({ length: 50 }, (_, index) => index + 1).map((qty) => (
                    <option key={qty} value={qty}>
                      {qty}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="service-media-row">
              <button className="dictation-btn" type="button">
                <span className="dictation-icon" aria-hidden>&#x1F3A4;</span>
                Touchez ici pour dicter
              </button>
              <button className="dictation-btn" type="button">
                <span className="dictation-icon" aria-hidden>&#x1F3A4;</span>
                Touchez ici pour dicter
              </button>
            </div>
            <div className="row" style={{ gap: "0.5rem", alignItems: "center" }}>
              <button
                className="media-icon-btn"
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Ajouter une photo"
              >
                &#x1F4F7;
              </button>
              <span className="muted" style={{ fontSize: "0.82rem" }}>max 40s</span>
              <input ref={fileInputRef} type="file" accept="image/*,video/*" multiple hidden />
              <input ref={videoInputRef} type="file" accept="video/*" hidden />
            </div>

            <Button type="button" onClick={addProductLine}>
              + {t("Ajouter", "Add")}
            </Button>

            {productLines.length > 0 && (
              <div className="stack">
                {productLines.map((line) => (
                  <div key={line.id} className="order-line">
                    <div>
                      <strong>{line.quantity} x</strong> {line.description}
                    </div>
                    <button
                      type="button"
                      className="order-line-remove"
                      onClick={() => removeProductLine(line.id)}
                    >
                      {t("Retirer", "Remove")}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Lieu de livraison */}
        <Card className="stack">
          <h3>{t("Lieu de livraison", "Delivery location")}</h3>
          <div className="delivery-toggle">
            <button
              type="button"
              className={deliveryMode === "bureau" ? "delivery-toggle-btn is-active" : "delivery-toggle-btn"}
              onClick={() => setDeliveryMode("bureau")}
            >
              <span aria-hidden>&#x1F3E2;</span> {t("Livrer au bureau", "Deliver to office")}
            </button>
            <button
              type="button"
              className={deliveryMode === "client" ? "delivery-toggle-btn is-active" : "delivery-toggle-btn"}
              onClick={() => setDeliveryMode("client")}
            >
              <span aria-hidden>&#x1F3E0;</span> {t("Livrer chez le client", "Deliver to client")}
            </button>
          </div>
          <div className="info-banner info-banner-blue">
            <span className="info-banner-icon" aria-hidden>&#x1F4B0;</span>
            {t("Des frais de manutention et transport sont applicables.", "Handling and transportation fees apply.")}
          </div>

          {deliveryMode === "bureau" ? (
            <div className="stack">
              <div className="row spread align-center">
                <h4>{t("Adresse du bureau", "Office address")}</h4>
                <button type="button" className="add-btn" onClick={addOfficeAddress}>
                  + {t("Ajouter une autre adresse", "Add another address")}
                </button>
              </div>
              {officeAddresses.map((entry) => (
                <div className="stack office-address-block" key={entry.id}>
                  <div className="service-grid-2">
                    <div className="field">
                      <label>{t("Nom (ex: Bureau secondaire)", "Name (e.g. Secondary office)")}</label>
                      <Input
                        value={entry.label}
                        onChange={(event) =>
                          updateOfficeAddress(entry.id, { label: event.target.value })
                        }
                      />
                    </div>
                    <div className="field">
                      <label>{t("Adresse", "Address")}</label>
                      <Input
                        value={entry.address}
                        onChange={(event) =>
                          updateOfficeAddress(entry.id, { address: event.target.value })
                        }
                      />
                    </div>
                    <div className="field">
                      <label>{t("Ville", "City")}</label>
                      <Input
                        value={entry.city}
                        onChange={(event) =>
                          updateOfficeAddress(entry.id, { city: event.target.value })
                        }
                      />
                    </div>
                    <div className="field">
                      <label>{t("Code postal", "Postal code")}</label>
                      <Input
                        value={entry.postalCode}
                        onChange={(event) =>
                          updateOfficeAddress(entry.id, { postalCode: event.target.value })
                        }
                      />
                    </div>
                  </div>
                  <Button type="button" variant="secondary">
                    {t("Sauvegarder", "Save")}
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted">
              {t("La livraison sera faite à l'adresse client indiquée dans les informations du client.", "Delivery will be made to the customer address indicated in the customer information.")}
            </p>
          )}
        </Card>

        {/* Informations supplémentaires (optionnel) */}
        <Card className="stack">
          <h3 className="card-title-with-icon">
            {t("Informations supplémentaires", "Additional Information")} <span className="card-optional">({t("optionnel", "optional")})</span>
          </h3>
          <div className="service-two-col">
            <div className="stack">
              <strong>{t("Contact de réception", "Receiving contact")}</strong>
              <p className="muted" style={{ fontSize: "0.82rem", marginTop: "-0.5rem" }}>
                {t("Personne responsable sur les lieux à contacter", "Person responsible on site to contact")}
              </p>
              <div className="field">
                <Input
                  placeholder={t("Nom du récepteur", "Receiver name")}
                  value={receiverName}
                  onChange={(event) => setReceiverName(event.target.value)}
                />
              </div>
              <div className="field">
                <div className="input-with-icon">
                  <span className="input-icon" aria-hidden>&#x1F4DE;</span>
                  <input
                    className="input input-has-icon"
                    placeholder="+1 514-XXX-XXXX"
                    value={receiverPhone}
                    onChange={(event) => setReceiverPhone(event.target.value)}
                  />
                </div>
              </div>
            </div>
            <div className="stack">
              <strong>{t("Instructions spéciales", "Special instructions")}</strong>
              <textarea
                className="input"
                rows={4}
                placeholder={t("Ex: Programmation en extra, laisser dans une salle\u2026", "E.g. After-hours delivery, leave in a room\u2026")}
                value={specialInstructions}
                onChange={(event) => setSpecialInstructions(event.target.value)}
              />
            </div>
          </div>
        </Card>

        {feedback ? (
          <p className={feedback.includes("succès") ? "feedback-ok" : "feedback-error"}>
            {feedback}
          </p>
        ) : null}

        {/* Action buttons */}
        <div className="order-action-buttons">
          <button
            type="submit"
            className="order-pay-btn order-pay-now"
            disabled={isSubmitting}
            onClick={(e) => {
              e.preventDefault();
              void handleSubmit(e as unknown as FormEvent<HTMLFormElement>, true);
            }}
          >
            <span aria-hidden>&#x1F4B3;</span>
            {isSubmitting ? t("En cours...", "In progress...") : t("Payer et placer la commande", "Pay and place order")}
          </button>
          <button
            type="button"
            className="order-pay-btn order-pay-later"
            disabled={isSubmitting}
            onClick={(e) => void handleSubmit(e as unknown as FormEvent<HTMLFormElement>, false)}
          >
            <span aria-hidden>&#x1F552;</span>
            {isSubmitting ? t("En cours...", "In progress...") : t("Placer la commande, payer plus tard", "Place order, pay later")}
          </button>
        </div>
      </form>
    </section>
  );
}
