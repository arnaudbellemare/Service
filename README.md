# Service App (TypeScript + React + Vite)

This repo now contains a full TypeScript source app layered on top of the original compiled `script.js` artifact.

## Stack

- React 18 (`ReactDOM.createRoot`)
- Vite + `vite-plugin-pwa`
- React Router (v7)
- Supabase typed client (`@supabase/supabase-js`)
- Radix UI primitives
- jsPDF for ticket reports
- Tinybird typed analytics tracking (`page_hit`, `web_vital`)

## Quick Start

1. Install dependencies:

```bash
npm install
```

2. Copy envs:

```bash
cp .env.example .env
```

3. Run development server:

```bash
npm run dev
```

4. Create video with Remotion:

```bash
npm run video:studio
# and render:
npm run video:render
```

If Supabase env vars are missing, the app starts in Guest mode automatically with local demo ticket data.

## Remotion Video

- Entry point: `remotion/index.ts`
- Composition ID: `ServiceShowcase`
- Output path: `out/service-showcase.mp4`
- Uses branding asset: `public/logo-velora.png`
- Voiceover timing + caption text: `remotion/ServiceShowcaseVideo.tsx` in `voiceoverScript`

### Customize script timing

Edit `voiceoverScript` to match your narration:

```ts
const voiceoverScript = [
  {fromSec: 0, toSec: 5, line: "Intro line"},
  {fromSec: 5, toSec: 13, line: "Workflow line"},
  {fromSec: 13, toSec: 17, line: "Process line"},
  {fromSec: 17, toSec: 20, line: "Outro line"}
];
```

Also customize scene copy in:
- `features` array for workflow cards
- `steps` array inside `Timeline`

## Structure

- `src/types/supabase.ts`: generated-style DB types and shared model aliases.
- `src/lib/supabaseClient.ts`: typed Supabase client.
- `src/services/ticketsService.ts`: typed ticket/comment data functions.
- `src/auth/`: typed auth hooks and auth wrappers.
- `src/analytics/`: Tinybird event wrapper + page/web-vitals tracking.
- `src/reports/ticketReport.ts`: `generateTicketReport(ticket)` helper.
- `src/router/`: route config and typed route params usage in pages.
