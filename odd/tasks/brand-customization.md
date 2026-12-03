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

- T1 [S5,S6,S7] SiteSettings model + migration, schema, db helpers, `/api/settings` GET/PATCH, RBAC matrix, tests — inline — commit: pending
- T2 [S2,S3,S4] Palette derivation (`src/lib/theme.ts`), font registry, root layout applies vars/font/favicon, logo via brand context in navbar/login, tests — inline — commit: pending
- T3 [S1,S2,S3,S4,S5,S7] Settings page "Apariencia" UI (admin only), preview, restore — inline — commit: pending
- T4 [S5,S6] Independent verification (Risk item 2: values injected into page styles, admin-only endpoint) — gentle-ai-verify — pending

## Log

- L1 — "Claude, debemos implementar en made que el logo y los colores sean personalizables, tambien la fuente, deberiamos agregarlo a configuracion como admin. ¿Cual seria el plan?"
- L2 — Decisions: colors "Principal + acento + fondo (resto derivado)"; font "Lista curada de Google Fonts"; scope "Favicon personalizable".
- L3 — "Si, implementalo"
