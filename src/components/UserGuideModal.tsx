import { useEffect, useState } from "react";
import { useLocale } from "../i18n/LocaleProvider";

interface GuideCard {
  icon: string;
  titleFr: string;
  titleEn: string;
  textFr: string;
  textEn: string;
}

interface GuideStep {
  cards: GuideCard[];
}

const guideSteps: GuideStep[] = [
  {
    cards: [
      {
        icon: "\uD83D\uDD14",
        titleFr: "Notifications",
        titleEn: "Notifications",
        textFr:
          "Cliquez sur la cloche pour voir vos notifications. Un badge rouge indique les messages non lus et les mises \u00e0 jour sur vos tickets, commandes et soumissions.",
        textEn:
          "Click the bell to see your notifications. A red badge shows unread messages and updates about tickets, orders, and submissions."
      },
      {
        icon: "\u2600\uFE0F",
        titleFr: "Mode Sombre / Clair",
        titleEn: "Dark / Light Mode",
        textFr:
          "Cliquez sur cette ic\u00f4ne pour basculer entre le mode clair et le mode sombre. Choisissez ce qui est le plus confortable pour vos yeux.",
        textEn:
          "Click this icon to toggle between light and dark mode. Choose what is easiest on your eyes."
      },
      {
        icon: "\uD83C\uDF10",
        titleFr: "Langue",
        titleEn: "Language",
        textFr:
          "Cliquez pour changer la langue de l\u2019application entre le fran\u00e7ais et l\u2019anglais. Tous les textes et notifications s\u2019adaptent automatiquement.",
        textEn:
          "Click to switch the app language between French and English. All texts and notifications adapt automatically."
      },
      {
        icon: "\uD83C\uDFE0",
        titleFr: "Accueil",
        titleEn: "Home",
        textFr:
          "Cliquez sur le bouton Accueil ou le logo Gestion Velora pour revenir au menu principal \u00e0 tout moment.",
        textEn:
          "Click the Home button or the Gestion Velora logo to return to the main menu at any time."
      }
    ]
  },
  {
    cards: [
      {
        icon: "\uD83D\uDCDE",
        titleFr: "Appel de Service",
        titleEn: "Service Call",
        textFr:
          "Cr\u00e9ez un ticket d\u2019intervention pour signaler un probl\u00e8me ou demander un service. Remplissez les informations du site, s\u00e9lectionnez la cat\u00e9gorie et d\u00e9crivez le probl\u00e8me.",
        textEn:
          "Create an intervention ticket to report a problem or request a service. Fill in the site information, select the category and describe the problem."
      },
      {
        icon: "\uD83D\uDCE6",
        titleFr: "Commandes",
        titleEn: "Orders",
        textFr:
          "Passez une commande de produits ou mat\u00e9riel. D\u00e9crivez les articles souhait\u00e9s, choisissez le lieu de livraison et confirmez.",
        textEn:
          "Place an order for products or materials. Describe the desired items, choose the delivery location and confirm."
      },
      {
        icon: "\uD83C\uDFEA",
        titleFr: "Boutique",
        titleEn: "Shop",
        textFr:
          "Parcourez notre catalogue de produits. Ajoutez des articles au panier et proc\u00e9dez au paiement en quelques clics.",
        textEn:
          "Browse our product catalog. Add items to your cart and proceed to checkout in a few clicks."
      }
    ]
  },
  {
    cards: [
      {
        icon: "\uD83D\uDCC4",
        titleFr: "Soumissions",
        titleEn: "Quotes",
        textFr:
          "Demandez une soumission pour un projet ou un service sp\u00e9cifique. D\u00e9crivez vos besoins en d\u00e9tail et nous vous enverrons un devis.",
        textEn:
          "Request a quote for a specific project or service. Describe your needs in detail and we will send you an estimate."
      },
      {
        icon: "\uD83D\uDC77",
        titleFr: "Projet",
        titleEn: "Project",
        textFr:
          "Suivez l\u2019avancement de vos projets en cours. Consultez les d\u00e9tails, les t\u00e2ches et les mises \u00e0 jour.",
        textEn:
          "Track the progress of your ongoing projects. View details, tasks and updates."
      },
      {
        icon: "\uD83D\uDCCA",
        titleFr: "Suivi",
        titleEn: "Tracking",
        textFr:
          "Acc\u00e9dez au tableau de bord de suivi pour voir l\u2019\u00e9tat de vos tickets, commandes et soumissions en un coup d\u2019\u0153il.",
        textEn:
          "Access the tracking dashboard to see the status of your tickets, orders and submissions at a glance."
      }
    ]
  },
  {
    cards: [
      {
        icon: "\u2795",
        titleFr: "Cr\u00e9er un ticket",
        titleEn: "Create a ticket",
        textFr:
          "Choisissez votre client ou SDC, remplissez les informations du site, indiquez l\u2019urgence et d\u00e9crivez le probl\u00e8me. Ajoutez des photos si n\u00e9cessaire.",
        textEn:
          "Choose your client or SDC, fill in the site information, indicate urgency and describe the problem. Add photos if needed."
      },
      {
        icon: "\uD83D\uDCC5",
        titleFr: "Disponibilit\u00e9s",
        titleEn: "Availability",
        textFr:
          "Ajoutez vos disponibilit\u00e9s (min 2, max 5) pour nous aider \u00e0 planifier l\u2019intervention. Plus vous en fournissez, mieux c\u2019est.",
        textEn:
          "Add your availability (min 2, max 5) to help us plan the intervention. The more you provide, the better."
      },
      {
        icon: "\uD83C\uDFF7\uFE0F",
        titleFr: "Cat\u00e9gories",
        titleEn: "Categories",
        textFr:
          "S\u00e9lectionnez jusqu\u2019\u00e0 2 cat\u00e9gories de service pour nous aider \u00e0 acheminer votre demande au bon technicien.",
        textEn:
          "Select up to 2 service categories to help us route your request to the right technician."
      }
    ]
  },
  {
    cards: [
      {
        icon: "\uD83C\uDF99\uFE0F",
        titleFr: "Dict\u00e9e vocale",
        titleEn: "Voice Dictation",
        textFr:
          "Utilisez le bouton de dict\u00e9e pour d\u00e9crire le probl\u00e8me avec votre voix. Plus rapide que de taper!",
        textEn:
          "Use the dictation button to describe the problem with your voice. Faster than typing!"
      },
      {
        icon: "\uD83D\uDCF7",
        titleFr: "Photos et vid\u00e9os",
        titleEn: "Photos and Videos",
        textFr:
          "Joignez des photos ou une vid\u00e9o (max 40s) pour nous montrer le probl\u00e8me. Les fichiers ne doivent pas d\u00e9passer 100 Mo.",
        textEn:
          "Attach photos or a video (max 40s) to show us the problem. Files must not exceed 100 MB."
      },
      {
        icon: "\uD83D\uDCDD",
        titleFr: "Instructions sp\u00e9ciales",
        titleEn: "Special Instructions",
        textFr:
          "Ajoutez des instructions d\u2019acc\u00e8s (code lockbox, intercom, etc.) et le contact sur site pour faciliter l\u2019intervention.",
        textEn:
          "Add access instructions (lockbox code, intercom, etc.) and the on-site contact to facilitate the intervention."
      }
    ]
  },
  {
    cards: [
      {
        icon: "\uD83D\uDED2",
        titleFr: "Panier d\u2019achat",
        titleEn: "Shopping Cart",
        textFr:
          "Votre panier se met \u00e0 jour en temps r\u00e9el. Ajustez les quantit\u00e9s, retirez des articles et proc\u00e9dez au paiement quand vous \u00eates pr\u00eat.",
        textEn:
          "Your cart updates in real time. Adjust quantities, remove items and proceed to checkout when ready."
      },
      {
        icon: "\uD83D\uDE9A",
        titleFr: "Livraison",
        titleEn: "Delivery",
        textFr:
          "Choisissez entre livrer au bureau ou chez le client. Des frais de manutention et transport sont applicables.",
        textEn:
          "Choose between delivering to the office or to the client. Handling and transport fees apply."
      },
      {
        icon: "\uD83D\uDCB3",
        titleFr: "Paiement",
        titleEn: "Payment",
        textFr:
          "Payez par carte de cr\u00e9dit (s\u00e9curis\u00e9 par Stripe), ch\u00e8que ou virement bancaire.",
        textEn:
          "Pay by credit card (secured by Stripe), check or bank transfer."
      }
    ]
  },
  {
    cards: [
      {
        icon: "\uD83D\uDCCA",
        titleFr: "Tableau de suivi",
        titleEn: "Tracking Dashboard",
        textFr:
          "Consultez tous vos tickets, commandes et soumissions en un seul endroit. Filtrez par statut et recherchez par mot-cl\u00e9.",
        textEn:
          "View all your tickets, orders and submissions in one place. Filter by status and search by keyword."
      },
      {
        icon: "\uD83D\uDCAC",
        titleFr: "Messagerie",
        titleEn: "Messaging",
        textFr:
          "Communiquez directement avec notre \u00e9quipe via la messagerie int\u00e9gr\u00e9e. Recevez des mises \u00e0 jour en temps r\u00e9el.",
        textEn:
          "Communicate directly with our team via the built-in messaging. Receive real-time updates."
      },
      {
        icon: "\u2753",
        titleFr: "Aide et support",
        titleEn: "Help and Support",
        textFr:
          "Besoin d\u2019aide? Cliquez sur le bouton d\u2019aide ou consultez ce guide \u00e0 tout moment depuis le menu principal.",
        textEn:
          "Need help? Click the help button or consult this guide at any time from the main menu."
      }
    ]
  }
];

const TOTAL_STEPS = guideSteps.length;

interface UserGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export function UserGuideModal({ open, onClose }: UserGuideModalProps): JSX.Element | null {
  const { t } = useLocale();
  const [currentStep, setCurrentStep] = useState(0);

  useEffect(() => {
    if (!open) {
      setCurrentStep(0);
    }
  }, [open]);

  const step = guideSteps[currentStep];

  const goBack = () => {
    setCurrentStep((prev) => Math.max(0, prev - 1));
  };

  const goNext = () => {
    if (currentStep < TOTAL_STEPS - 1) {
      setCurrentStep((prev) => prev + 1);
    } else {
      onClose();
    }
  };

  return (
    <>
      {open && (
        <div className="guide-panel-backdrop" onClick={onClose} aria-hidden />
      )}
      <aside
        className={open ? "guide-panel is-open" : "guide-panel"}
        role="dialog"
        aria-modal="true"
        aria-label={t("Guide d'utilisation", "User Guide")}
      >
        <header className="guide-panel-header">
          <div className="guide-panel-title-row">
            <span className="guide-panel-icon" aria-hidden>&#x2753;</span>
            <h3>{t("Guide d'utilisation", "User Guide")}</h3>
          </div>
          <button
            className="guide-close-btn"
            type="button"
            onClick={onClose}
            aria-label={t("Fermer", "Close")}
          >
            &#x2715;
          </button>
        </header>

        <div className="guide-panel-progress">
          <div className="guide-dots">
            {Array.from({ length: TOTAL_STEPS }, (_, i) => (
              <button
                key={i}
                className={i === currentStep ? "guide-dot active" : "guide-dot"}
                type="button"
                onClick={() => setCurrentStep(i)}
                aria-label={`${t("Étape", "Step")} ${i + 1}`}
              />
            ))}
          </div>
          <span className="guide-step-label">
            {currentStep + 1} / {TOTAL_STEPS}
          </span>
        </div>

        <div className="guide-panel-body">
          {step.cards.map((card, index) => (
            <article className="guide-card" key={index}>
              <span className="guide-card-icon" aria-hidden>{card.icon}</span>
              <div>
                <strong>{t(card.titleFr, card.titleEn)}</strong>
                <p>{t(card.textFr, card.textEn)}</p>
              </div>
            </article>
          ))}
        </div>

        <footer className="guide-panel-footer">
          <button
            className="guide-nav-btn guide-nav-prev"
            type="button"
            onClick={goBack}
            disabled={currentStep === 0}
          >
            &#x2190; {t("Précédent", "Previous")}
          </button>
          <button
            className="guide-nav-btn guide-nav-next"
            type="button"
            onClick={goNext}
          >
            {currentStep === TOTAL_STEPS - 1
              ? t("Terminer", "Finish")
              : t("Suivant", "Next")}{" "}
            &#x2192;
          </button>
        </footer>
      </aside>
    </>
  );
}
