import {AbsoluteFill, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from "remotion";

export const SERVICE_SHOWCASE_ID = "ServiceShowcase";
export const SERVICE_SHOWCASE_WIDTH = 3840;
export const SERVICE_SHOWCASE_HEIGHT = 2160;
export const SERVICE_SHOWCASE_FPS = 30;

const tone = {
  bg: "#080c14",
  panel: "rgba(255,255,255,0.08)",
  line: "rgba(255,255,255,0.22)",
  text: "#f6f8fc",
  muted: "#b9c2d1",
  accent: "#9be4d4"
};

const BrandLockup = (): JSX.Element => {
  return (
    <div
      style={{
        position: "absolute",
        top: 40,
        right: 90,
        display: "flex",
        alignItems: "center",
        gap: 18,
        padding: "14px 30px",
        borderRadius: 999,
        border: `1px solid ${tone.line}`,
        background: "rgba(5, 9, 16, 0.75)",
        backdropFilter: "blur(20px)",
        boxShadow: "0 15px 35px rgba(0,0,0,0.45)"
      }}
    >
      <Img src={staticFile("logo-velora.png")} style={{width: 64, height: 64, objectFit: "contain"}} />
      <div style={{display: "flex", flexDirection: "column", lineHeight: 1}}>
        <span style={{color: tone.text, fontSize: 54, letterSpacing: -1, fontWeight: 700}}>Velora Service</span>
        <span style={{color: tone.accent, fontSize: 22, letterSpacing: 0.4}}>Le travail est un service, pas une friction.</span>
      </div>
    </div>
  );
};

const TopCaption = ({
  line,
  subline,
  side = "left",
  bottom = 76
}: {
  line: string;
  subline?: string;
  side?: "left" | "right";
  bottom?: number;
}): JSX.Element => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const appear = spring({frame, fps, durationInFrames: 32});
  const y = interpolate(appear, [0, 1], [-12, 0]);
  return (
    <div
      style={{
        position: "absolute",
        left: side === "left" ? 120 : undefined,
        right: side === "right" ? 120 : undefined,
        bottom,
        opacity: appear,
        transform: `translateY(${y}px)`,
        maxWidth: 1100,
        textAlign: side === "left" ? "left" : "right",
        padding: "0.5rem 1.25rem",
        borderRadius: 24,
        border: `1px solid rgba(255,255,255,0.15)`,
        background: "rgba(2, 5, 12, 0.6)",
        boxShadow: "0 25px 60px rgba(2,5,12,0.8)",
        backdropFilter: "blur(16px)"
      }}
    >
      <h1
        style={{
          margin: 0,
          color: tone.text,
          fontWeight: 640,
          letterSpacing: -1.2,
          fontSize: 64,
          lineHeight: 1.05,
          textShadow: "0 2px 18px rgba(0,0,0,0.45)"
        }}
      >
        {line}
      </h1>
      {subline ? (
        <p
          style={{
            margin: "10px 0 0 0",
            color: tone.muted,
            fontSize: 28,
            letterSpacing: -0.2,
            textShadow: "0 1px 10px rgba(0,0,0,0.35)"
          }}
        >
          {subline}
        </p>
      ) : null}
    </div>
  );
};

const SceneFade = ({
  durationInFrames,
  fadeFrames = 16,
  children
}: {
  durationInFrames: number;
  fadeFrames?: number;
  children: React.ReactNode;
}): JSX.Element => {
  const frame = useCurrentFrame();
  const fadeIn = interpolate(frame, [0, fadeFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp"
  });
  const fadeOut = interpolate(frame, [durationInFrames - fadeFrames, durationInFrames], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp"
  });
  return <AbsoluteFill style={{opacity: Math.min(fadeIn, fadeOut)}}>{children}</AbsoluteFill>;
};

const UiHero = ({
  src,
  zoomFrom = 1,
  zoomTo = 1.02,
  tiltFrom = 3.5,
  tiltTo = 0
}: {
  src: string;
  zoomFrom?: number;
  zoomTo?: number;
  tiltFrom?: number;
  tiltTo?: number;
}): JSX.Element => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const settle = spring({frame, fps, durationInFrames: 38});
  const zoom = interpolate(frame, [0, fps * 4], [zoomFrom, zoomTo], {extrapolateRight: "clamp"});
  const driftX = interpolate(frame, [0, fps * 4], [8, -10], {extrapolateRight: "clamp"});
  const driftY = interpolate(frame, [0, fps * 4], [4, -4], {extrapolateRight: "clamp"});
  const tilt = interpolate(frame, [0, fps * 2.4], [tiltFrom, tiltTo], {extrapolateRight: "clamp"});
  const panelWidth = Math.min(width * 0.68, (height - 620) * (4 / 3));

  return (
    <AbsoluteFill style={{justifyContent: "center", alignItems: "center", paddingTop: 120}}>
      <div
        style={{
          width: panelWidth,
          borderRadius: 42,
          padding: 18,
          background: tone.panel,
          border: `1px solid ${tone.line}`,
          boxShadow: "0 70px 150px rgba(0,0,0,0.55)",
          transform: `scale(${interpolate(settle, [0, 1], [0.94, 1])}) rotateX(${tilt}deg)`,
          transformOrigin: "center bottom",
          overflow: "hidden"
        }}
      >
        <div style={{borderRadius: 30, overflow: "hidden", border: `1px solid ${tone.line}`, position: "relative"}}>
          <Img
            src={src}
            style={{
              width: "100%",
              transform: `translate(${driftX}px, ${driftY}px) scale(${zoom})`,
              transformOrigin: "center center"
            }}
          />
          <div style={{position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(5,9,16,0.02), rgba(5,9,16,0.08))"}} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

const TablePreview = ({
  rows,
  image,
  footer
}: {
  rows: {label: string; value: string; meta?: string}[];
  image: string;
  footer?: string;
}) => (
  <div
    style={{
      borderRadius: 22,
      border: "1px solid rgba(255,255,255,0.16)",
      background: "rgba(4, 8, 16, 0.9)",
      padding: "6px",
      display: "flex",
      flexDirection: "column",
      minHeight: 340,
      gap: 6
    }}
  >
    <div
      style={{
        borderRadius: 16,
        overflow: "hidden",
        border: "1px solid rgba(255,255,255,0.25)",
        height: 180,
        position: "relative"
      }}
    >
      <Img
        src={staticFile(image)}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover"
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "linear-gradient(180deg, rgba(0,0,0,0.15), rgba(0,0,0,0.7)), linear-gradient(90deg, rgba(0,0,0,0.15), rgba(0,0,0,0.2))"
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 18,
          bottom: 14,
          fontSize: 12,
          letterSpacing: 2,
          textTransform: "uppercase",
          color: "#f6f8fc",
          fontWeight: 600
        }}
      >
        Aperçu Table
      </div>
    </div>
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "2fr 3fr 1fr",
        fontSize: 12,
        color: "rgba(255,255,255,0.6)",
        letterSpacing: 1.4,
        textTransform: "uppercase"
      }}
    >
      <span>Champ</span>
      <span>Valeur</span>
      <span>Info</span>
    </div>
    <div
      style={{
        display: "grid",
        gap: 6,
        flex: 1
      }}
    >
      {rows.map((row, index) => (
        <div
          key={`${row.label}-${row.value}-${index}`}
          style={{
            display: "grid",
            gridTemplateColumns: "2fr 3fr 1fr",
            alignItems: "center",
            gap: 6,
            padding: "6px 0",
            borderBottom: index < rows.length - 1 ? "1px solid rgba(255,255,255,0.12)" : "none"
          }}
        >
          <div style={{fontSize: 16, fontWeight: 600, color: tone.text}}>{row.label}</div>
          <div style={{color: "#f4f6fa", fontSize: 16}}>{row.value}</div>
          <div style={{fontSize: 14, color: tone.accent, fontWeight: 600, textAlign: "right"}}>
            {row.meta ?? "-"}
          </div>
        </div>
      ))}
    </div>
    {footer ? (
      <div
        style={{
          fontSize: 12,
          color: "#d7fce6",
          textTransform: "uppercase",
          letterSpacing: 1.6,
          paddingTop: 8,
          borderTop: "1px solid rgba(255,255,255,0.08)"
        }}
      >
        {footer}
      </div>
    ) : null}
  </div>
);

const IssueActionResolutionScene = (): JSX.Element => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const padX = width * 0.065;
  const padY = height * 0.085;
  const bottomPad = height * 0.07;
  const cardGap = width * 0.02;
  const cardWidth = (width - padX * 2 - cardGap * 2) / 3;
  const cardHeight = height * 0.52;
  const appear = spring({frame, fps, durationInFrames: 36});

const cards = [
    {
      title: "Problème",
      badge: "Nouveau signalement résident",
      summary: "Interphone du hall hors service, intervention requise.",
      image: "remotion-captures-tablet/service-call.png",
      accent: "#ffb98a",
      metric: "Priorité : Élevée",
      detail: "Objectif réponse : 3 min",
      rows: [
        {label: "Ticket", value: "SR-4820", meta: "Urgent"},
        {label: "Statut", value: "Nouveau", meta: "En attente"},
        {label: "Site", value: "Hall principal", meta: "Interphone"}
      ]
    },
    {
      title: "Intervention",
      badge: "Dispatch en direct",
      summary: "Technicien assigné, matériel sélectionné, progression partagée.",
      image: "remotion-captures-tablet/orders.png",
      accent: "#9fd7ff",
      metric: "ETA : 2 h",
      detail: "Tableau de bord temps réel",
      rows: [
        {label: "Technicien", value: "Mia Chen", meta: "14h / Québec"},
        {label: "Matériel", value: "Caméra #6", meta: "Sélectionnée"},
        {label: "Progression", value: "62 % complète", meta: "En cours"}
      ],
      footer: "Tableau de bord temps réel"
    },
    {
      title: "Résolution",
      badge: "Ticket résolu",
      summary: "Suivi partagé, le résident confirme le retour en ligne.",
      image: "remotion-captures-tablet/tracking.png",
      accent: "#9be4d4",
      metric: "Statut : Fermé",
      detail: "Garantie 24 mois",
      rows: [
        {label: "Confirmation", value: "Résident satisfait", meta: "✓"},
        {label: "Facturation", value: "Commande envoyée", meta: "$1 840"},
        {label: "Suivi", value: "Équipe notifiée", meta: "Dashboard"}
      ]
    }
  ];

  const pointerXPositions = cards.map((_, index) => padX + index * (cardWidth + cardGap) + cardWidth * 0.55);
  const pointerYPositions = [padY + cardHeight * 0.55, padY + cardHeight * 0.48, padY + cardHeight * 0.52];
  const pointerX = interpolate(frame, [40, 110, 180, 260], [pointerXPositions[0], pointerXPositions[1], pointerXPositions[1] + 10, pointerXPositions[2]], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp"
  });
  const pointerY = interpolate(frame, [40, 110, 180, 260], [pointerYPositions[0], pointerYPositions[1], pointerYPositions[1] - 12, pointerYPositions[2]], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp"
  });
  const pointerPulse = spring({
    frame: frame - 60,
    fps,
    config: {damping: 200},
    durationInFrames: 20
  });
  const pointerWiggle = Math.sin(frame / 16) * 4;

  return (
    <AbsoluteFill
      style={{
        padding: `${padY}px ${padX}px ${bottomPad}px ${padX}px`,
        opacity: appear
      }}
    >
      <div style={{display: "grid", gridTemplateRows: "auto 1fr auto", gap: 34, height: "100%"}}>
        <div>
          <h2
            style={{
              margin: 0,
              fontSize: 96,
              letterSpacing: -1.8,
              color: tone.text,
              fontWeight: 620
            }}
          >
            Problème. Intervention. Résolution.
          </h2>
          <p
            style={{
              margin: "12px 0 0",
              color: tone.muted,
              fontSize: 32,
              letterSpacing: -0.1
            }}
          >
            Trois moments distincts, une seule issue sereine.
          </p>
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
            gap: cardGap,
            alignItems: "stretch"
          }}
        >
          {cards.map((card, index) => {
            const entryAppear = spring({frame: frame - index * 12, fps, durationInFrames: 28});
            return (
              <div
                key={card.title}
                style={{
                  borderRadius: 32,
                  padding: "18px",
                  border: `1px solid ${tone.line}`,
                  background: "rgba(5, 9, 16, 0.9)",
                  boxShadow: `0 25px 80px rgba(0,0,0,0.55), inset 0 0 0 1px rgba(255,255,255,0.08)`,
                  display: "flex",
                  flexDirection: "column",
                  gap: 18,
                  minHeight: cardHeight,
                  transform: `translateY(${interpolate(entryAppear, [0, 1], [28, 0], {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp"
                  })}px)`,
                  opacity: entryAppear
                }}
              >
                <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8}}>
                  <h3 style={{margin: 0, fontSize: 32, color: tone.text}}>{card.title}</h3>
                  <span
                    style={{
                      borderRadius: 999,
                      padding: "6px 16px",
                      fontSize: 18,
                      color: card.accent,
                      border: `1px solid ${card.accent}`,
                      background: "rgba(255,255,255,0.04)"
                    }}
                  >
                    {card.badge}
                  </span>
                </div>
                <p style={{margin: 0, color: tone.muted, fontSize: 26, lineHeight: 1.35}}>{card.summary}</p>
                <div style={{marginTop: 12}}>
                  <TablePreview rows={card.rows} image={card.image} footer={card.footer} />
                </div>
                <div style={{display: "flex", justifyContent: "space-between", alignItems: "baseline"}}>
                  <span style={{fontSize: 22, color: card.accent, fontWeight: 600}}>{card.metric}</span>
                  <span style={{fontSize: 18, color: tone.muted}}>{card.detail}</span>
                </div>
              </div>
            );
          })}
        </div>
        <div style={{display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 24}}>
          <span style={{color: tone.muted, fontSize: 30}}>Le résident signale le problème.</span>
          <span style={{color: tone.muted, fontSize: 30}}>L'équipe est envoyée immédiatement.</span>
          <span style={{color: tone.muted, fontSize: 30}}>Travail terminé et statut partagé.</span>
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          width: 36,
          height: 36,
          borderRadius: 36,
          border: "3px solid rgba(255,255,255,0.92)",
          background: "rgba(0,0,0,0.35)",
          left: pointerX - 18 + pointerWiggle,
          top: pointerY - 18 + pointerWiggle,
          boxShadow: "0 10px 30px rgba(0,0,0,0.6)",
          opacity: interpolate(pointerPulse, [0, 1], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp"
          })
        }}
      />
    </AbsoluteFill>
  );
};

export const ServiceShowcaseVideo = (): JSX.Element => {
  const frame = useCurrentFrame();
  const pulse = interpolate(Math.sin(frame / 40), [-1, 1], [0.08, 0.2]);

  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(circle at 18% 18%, rgba(155,228,212,${pulse}), rgba(155,228,212,0) 40%), linear-gradient(155deg, #05070d 0%, ${tone.bg} 48%, #101725 100%)`,
        overflow: "hidden",
        fontFamily: "SF Pro Display, Helvetica Neue, Arial, sans-serif"
      }}
    >
      <Sequence from={0} durationInFrames={120}>
        <SceneFade durationInFrames={120} fadeFrames={18}>
          <UiHero src={staticFile("remotion-captures-tablet/home.png")} zoomFrom={1} zoomTo={1} />
          <BrandLockup />
          <TopCaption
            line="Votre centre des opérations."
            subline="Appels de service, commandes, soumissions, projets et suivi au même endroit."
            side="left"
            bottom={30}
          />
        </SceneFade>
      </Sequence>

      <Sequence from={108} durationInFrames={130}>
        <SceneFade durationInFrames={130} fadeFrames={18}>
          <UiHero src={staticFile("remotion-captures-tablet/orders.png")} zoomFrom={1.005} zoomTo={1.014} />
          <TopCaption
            line="Choisissez un flux de travail."
            subline="Passez rapidement des demandes entrantes aux opérations actives."
            side="right"
            bottom={30}
          />
        </SceneFade>
      </Sequence>

      <Sequence from={226} durationInFrames={150}>
        <SceneFade durationInFrames={150} fadeFrames={18}>
          <IssueActionResolutionScene />
        </SceneFade>
      </Sequence>

      <Sequence from={364} durationInFrames={150}>
        <SceneFade durationInFrames={150} fadeFrames={18}>
          <UiHero src={staticFile("remotion-captures-tablet/project.png")} zoomFrom={1} zoomTo={1} tiltFrom={0} tiltTo={0} />
          <TopCaption
            line="Exécution en toute clarté."
            subline="Suivez les interventions, les échéances et les résultats dans une vue sereine."
            side="left"
            bottom={40}
          />
        </SceneFade>
      </Sequence>

      <Sequence from={514} durationInFrames={86}>
        <SceneFade durationInFrames={86} fadeFrames={20}>
          <AbsoluteFill style={{justifyContent: "center", alignItems: "center", flexDirection: "column"}}>
            <Img
              src={staticFile("logo-velora.png")}
              style={{width: 180, height: 180, objectFit: "contain", marginBottom: 18}}
            />
            <div style={{color: tone.text, fontSize: 122, letterSpacing: -2.4, fontWeight: 700}}>Velora Service</div>
            <div style={{color: tone.accent, fontSize: 48, marginTop: 16, letterSpacing: -0.5}}>
              Velora Service — votre tranquillité, notre affaire.
            </div>
          </AbsoluteFill>
        </SceneFade>
      </Sequence>
    </AbsoluteFill>
  );
};
