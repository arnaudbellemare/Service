import { Link } from "react-router-dom";
import { isOwnerRole, useUserRole } from "../auth/useUserRole";
import { useLocale } from "../i18n/LocaleProvider";

interface WorkflowTile {
  key: string;
  labelFr: string;
  labelEn: string;
  descFr: string;
  descEn: string;
  to: string;
  iconSvg: string;
  themeClass: string;
}

const workflowTiles: WorkflowTile[] = [
  {
    key: "service-call",
    labelFr: "Appel de Service",
    labelEn: "Service Call",
    descFr: "Planifier une intervention",
    descEn: "Schedule a visit",
    to: "/appel-service",
    themeClass: "tile-forest",
    iconSvg: `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M13.5 6h-3A4.5 4.5 0 0 0 6 10.5v3a19.5 19.5 0 0 0 19.5 19.5h3A4.5 4.5 0 0 0 33 28.5v-3"/><path d="M33 6v9l-4.5-3L24 15V6h9Z"/><path d="M42 19.5a19.5 19.5 0 0 0-9-16.4"/><path d="M35.3 19.5A12 12 0 0 0 30 9.6"/></svg>`
  },
  {
    key: "orders",
    labelFr: "Commandes",
    labelEn: "Orders",
    descFr: "Gestion des commandes",
    descEn: "Manage orders",
    to: "/commandes",
    themeClass: "tile-earth",
    iconSvg: `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="4" width="32" height="40" rx="3"/><line x1="16" y1="14" x2="32" y2="14"/><line x1="16" y1="22" x2="32" y2="22"/><line x1="16" y1="30" x2="26" y2="30"/></svg>`
  },
  {
    key: "shop",
    labelFr: "Boutique",
    labelEn: "Shop",
    descFr: "Parcourir les produits",
    descEn: "Browse products",
    to: "/boutique",
    themeClass: "tile-ocean",
    iconSvg: `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 18v22a2 2 0 0 0 2 2h32a2 2 0 0 0 2-2V18"/><path d="M4 8h40l-3 10H7L4 8Z"/><path d="M20 28h8v14h-8z"/></svg>`
  },
  {
    key: "quotes",
    labelFr: "Soumissions",
    labelEn: "Quotes",
    descFr: "Demander un devis",
    descEn: "Request a quote",
    to: "/soumission",
    themeClass: "tile-sun",
    iconSvg: `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="6" width="36" height="36" rx="3"/><line x1="6" y1="18" x2="42" y2="18"/><line x1="6" y1="30" x2="42" y2="30"/><line x1="18" y1="6" x2="18" y2="42"/><line x1="30" y1="6" x2="30" y2="42"/></svg>`
  },
  {
    key: "project",
    labelFr: "Projet",
    labelEn: "Project",
    descFr: "Suivi de projets",
    descEn: "Track projects",
    to: "/tickets",
    themeClass: "tile-deep",
    iconSvg: `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 42h32"/><path d="M12 42V22l12-10 12 10v20"/><rect x="18" y="28" width="12" height="14"/><line x1="24" y1="4" x2="24" y2="12"/><path d="M16 22h16"/></svg>`
  },
  {
    key: "tracking",
    labelFr: "Suivi",
    labelEn: "Tracking",
    descFr: "Suivre vos demandes",
    descEn: "Track your requests",
    to: "/suivi",
    themeClass: "tile-twilight",
    iconSvg: `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="4" width="32" height="40" rx="3"/><line x1="16" y1="14" x2="16" y2="14.01"/><line x1="22" y1="14" x2="32" y2="14"/><line x1="16" y1="22" x2="16" y2="22.01"/><line x1="22" y1="22" x2="32" y2="22"/><line x1="16" y1="30" x2="16" y2="30.01"/><line x1="22" y1="30" x2="32" y2="30"/></svg>`
  }
];

function getTimeGreeting(language: "fr" | "en"): string {
  const hour = new Date().getHours();
  if (language === "fr") {
    if (hour < 12) return "Bonjour";
    if (hour < 18) return "Bon apres-midi";
    return "Bonsoir";
  }
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function HomePage(): JSX.Element {
  const { language, t } = useLocale();
  const { role } = useUserRole();
  const greeting = getTimeGreeting(language as "fr" | "en");
  const canAccessManager = isOwnerRole(role);
  const visibleTiles = canAccessManager
    ? [
        ...workflowTiles,
        {
          key: "manager",
          labelFr: "Gestionnaire Projet",
          labelEn: "Project Manager",
          descFr: "Piloter demandes et equipes",
          descEn: "Manage requests and teams",
          to: "/gestion-projet",
          themeClass: "tile-deep",
          iconSvg:
            `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="6" width="36" height="36" rx="3"/><path d="M16 34V20"/><path d="M24 34V14"/><path d="M32 34V24"/></svg>`
        }
      ]
    : workflowTiles;

  return (
    <section className="dashboard">
      <div className="dashboard-greeting">
        <h2 className="dashboard-title">
          {greeting}
          <span className="dashboard-title-bold">.</span>
        </h2>
        <p className="dashboard-subtitle">
          {t("Que souhaitez-vous faire aujourd'hui ?", "What would you like to do today?")}
        </p>
      </div>

      <div className="workflow-grid">
        {visibleTiles.map((tile, index) => (
          <Link
            key={tile.key}
            className={`workflow-tile ${tile.themeClass}`}
            to={tile.to}
            style={{ "--tile-delay": `${index * 80}ms` } as React.CSSProperties}
          >
            <div className="tile-blob" aria-hidden="true" />
            <div className="tile-blob-2" aria-hidden="true" />
            <span className="tile-arrow" aria-hidden="true">&rsaquo;</span>
            <span
              className="workflow-icon"
              aria-hidden="true"
              dangerouslySetInnerHTML={{ __html: tile.iconSvg }}
            />
            <span className="workflow-label">{t(tile.labelFr, tile.labelEn)}</span>
            <span className="workflow-desc">{t(tile.descFr, tile.descEn)}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
