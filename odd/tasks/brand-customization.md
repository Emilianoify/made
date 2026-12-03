# Brand customization (logo, colors, font, favicon)

Admin-only "Apariencia" section in Configuración. Settings live in a single-row `SiteSettings` table and are applied by the root layout.

## Specs

- S1 — "el logo y los colores sean personalizables, tambien la fuente, deberiamos agregarlo a configuracion como admin."
- S2 — Colors: "Principal + acento + fondo (resto derivado)". The rest of the palette is derived, keeping text contrast and warning when a pair does not read well.
- S3 — Font: "Lista curada de Google Fonts" (preloaded via next/font, chosen by key).
- S4 — Scope adds "Favicon personalizable".
- S5 — Only ADMIN can change appearance (PATCH guarded by `requireAdmin`); EMPLEADO does not see the section. Reading is public.
- S6 — Invalid input (non-hex colors, unknown font, foreign image URLs) is rejected with 400 and leaves stored settings unchanged; only validated hex values reach the page styles.
- S7 — "Restaurar" returns to the defaults (the current Made palette, Geist, `/logo.png`, `/favicon.ico`).

## Tasks

- T1 [S5,S6,S7] SiteSettings model + migration, schema, db helpers, `/api/settings` GET/PATCH, RBAC matrix, tests — inline — commit: 913efc1
- T2 [S2,S3,S4] Palette derivation (`src/lib/theme.ts`), font registry, root layout applies vars/font/favicon, logo via brand context in navbar/login, tests — inline — commit: 86b485f
- T3 [S1,S2,S3,S4,S5,S7] Settings page "Apariencia" UI (admin only), preview, restore — inline — commit: 0ea1838
- T4 [S5,S6] Independent verification (Risk item 2: values injected into page styles, admin-only endpoint) — gentle-ai-verify — S1-S7 met, no blockers; follow-up fix f598b9e

## Log

- L1 — "Claude, debemos implementar en made que el logo y los colores sean personalizables, tambien la fuente, deberiamos agregarlo a configuracion como admin. ¿Cual seria el plan?"
- L2 — Decisions: colors "Principal + acento + fondo (resto derivado)"; font "Lista curada de Google Fonts"; scope "Favicon personalizable".
- L3 — "Si, implementalo"
- L4 — Finding: `scripts/cleanup-orphans.ts` only counted product images as referenced, so `--apply` would have deleted the custom logo/favicon after the grace period. Fixed in 86b485f.
- L5 — Evidence: vitest 235/235, tsc clean, lint 0 errors, `next build` passes with the Dockerfile placeholder DATABASE_URL (all routes dynamic, including /login). Migration applied to local dev DB with `pnpm db:deploy`.
- L6 — Verify (gentle-ai-verify): S5, S6 met with evidence; S1-S4, S7 met by code and default-render checks (no PATCH against live DB). Non-blocking: (1) logo/favicon same key → fixed f598b9e; a crafted PATCH reusing a product's image key could still delete that product image on replacement (admin-only); (2) every page now renders per request (connection()), settings read cached; (3) public GET /api/settings reads DB uncached; (4) uppercase hex hand-edited in DB falls back to default.
