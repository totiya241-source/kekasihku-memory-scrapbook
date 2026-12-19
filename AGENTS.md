<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- No sign-in; the journal's state lives in one localStorage entry through `src/hooks/use-love-store.ts`. Lovable Cloud is used only for background push reminders. Why: the user wants the journal on the device, and push needs a server.
- Schedule, streak, points and daily-reset rules are pure functions in `src/lib/schedule.ts`, covered by `src/test/schedule.test.ts`. Why: keeps the rules testable without a browser.
- No remote images, audio or fonts: use inline SVG, Lucide icons, bundled `@fontsource` fonts and Web Audio synthesis (`src/lib/sound.ts`). Why: the user wants self-contained assets that cannot break.
- Browser storage, clock and randomness are read only after mount (the page renders a placeholder until the store is ready). Why: avoids SSR hydration mismatches.
- Offline support comes from `vite-plugin-pwa` (`generateSW`, output `dist/client/sw.js`), registered only by `src/lib/register-sw.ts`, which refuses dev, iframes and Lovable preview hosts; the manifest is the hand-written `public/manifest.webmanifest`. Why: a worker in previews serves stale code, and one registrar keeps the guards in one place.
- Background push: a dedicated worker `public/push-sw.js` (scope `/push/`, no fetch handler) registered by `src/lib/push-client.ts`, separate from the offline `/sw.js`. Why: push must never touch the offline cache or its preview guards.
- Push is sent from TanStack server code (`src/lib/push.server.ts`, WebCrypto only), triggered by the managed schedule `push-tick` calling `/api/public/jobs/push-tick`; no Supabase Edge Functions. Why: this stack runs server code on Workers.
- Which reminder is due is a pure WIB rule in `src/lib/push-schedule.ts` (reusing `buildSchedule`), tested in `src/test/push-schedule.test.ts`; the unique `push_deliveries` row is the send-once lock. Why: one source of schedule truth and no double notifications.
- Push tables have RLS on with no policies and are reached only through `supabaseAdmin`; a device is identified by its push endpoint. Why: there are no accounts.
- The VAPID key pair is derived from the `VAPID_SEED` secret. Why: only one random secret has to be stored.
