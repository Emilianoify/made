# Admin UX review — login flow, real dashboard, mobile

Branch `feat/admin-ux-review` (stacked on `feat/brand-customization`). Three steps from the functional + visual review, done in one branch with one commit per step.

## Specs

- S1 — "logee, hice para atras y me volvio a la pantalla de login en lugar de impedirme volver a atras con la sesion activa." Back after login must not show the login form while the session is active; logout must not leave the dashboard reachable with Back.
- S2 — "despues del login, no me pujo al dashboard." Login lands on `/dashboard`, which is a real page for both roles (today it redirects to products/orders).
- S3 — "Dashboard deberia mostrarme algunas metricas ... al comienzo ventas este mes, ventas mes pasado, pedidos nuevos ... algo asi." Decisions: drop "pedidos a cerrar" ("Sacarlo por ahora"); EMPLEADO sees "Solo métricas de pedidos" (no money). Revenue counts ACCEPTED orders only; months in America/Argentina/Buenos_Aires.
- S4 — "Y abajo si las cards que muestran lo mismo que el sidebar" — quick-access cards for the sections the role can open.
- S5 — "el sidebar deberia poder ocultarse." Desktop sidebar collapses to an icon rail; choice persists.
- S6 — "veo la navbar blanca cuando todo el fondo es crema." Admin header uses the page background and earns its space (section title, user/role, collapse toggle, Salir). Remove the cream gap between sidebar and content.
- S7 — "revision visual fuerte de como se ve en mobile, como se ve en desktop, combinacion de colores, facilidad para uso". From the review: money as `$ 2.400` everywhere (shared formatter), "1 pedidos" plural, products/orders as cards on mobile with actions visible, products search + category filter, lighter status badges, compact hours with reachable save.
- S8 — `/api/orders/stats` `totalRevenue` must not include rejected orders.

## Tasks

- T0 [S7] Shared `formatPrice` in `src/lib/format.ts` + test — inline — commit: 8eb61eb
- T1 [S1,S2,S5,S6] Auth navigation + admin shell (login replace/guard, logout replace, header, sidebar gap + collapse) — worker A — commit: d598e42
- T2 [S2,S3,S4,S8] Dashboard summary endpoint + dashboard page — worker B — commit: 072dfa1
- T3 [S7] Formatting rollout + mobile cards + products search/filter + badges + hours — worker C — commit: ae4294a + polish (see L5)
- T4 [S3] Independent verify: summary endpoint never returns money to EMPLEADO (Risk item 2) — gentle-ai-verify — S1, S3, S8 met, no blockers

## Log

- L1 — "Realiza una revision de funciones, por ejemplo, logee, hice para atras y me volvio a la pantalla de login en lugar de impedirme volver a atras con la sesion activa. Eso despues del login, no me pujo al dashboard. Otra cosa para que tengo la opcion de dashboard si me lleva a productos? Dashboard deberia mostrarme algunas metricas. ¿Que propones? yo pensaba en algunas cards tipo menu de opciones, al comienzo ventas este mes, ventas mes pasado, pedidos nuevos, pedidos a cerrar, algo asi. Y abajo si las cards que muestran lo mismo que el sidebar, el sidebar deberia poder ocultarse. Hace una revision visual fuerte de como se ve en mobile, como se ve en desktop, combinacion de colores, facilidad para uso y si harias cosas en 3 pasos, ademas veo la navbar blanca cuando todo el fondo es crema."
- L2 — Decisions: "pedidos a cerrar" → "Sacarlo por ahora"; EMPLEADO → "Solo métricas de pedidos"; rollout → "Los 3 pasos seguidos".
- L3 — Evidence (browser + explorer): login uses `router.push("/dashboard")` (src/app/login/page.tsx:53); `/dashboard` redirects by role (src/app/dashboard/page.tsx:19); sidebar root has no width inside a 256px `lg:flex` aside → cream gap (src/components/admin/dashboard-shell.tsx:28, sidebar.tsx:50); header `bg-card` white (admin-header.tsx:20); stats have no date range and totalRevenue sums all statuses (src/lib/db/order.ts:55-61); money is inline `$${x.toFixed(2)}` in orders/products/stats cards/menu/whatsapp; mobile tables push actions off-screen.
- L4 — Verify: S1, S3, S8 met; EMPLEADO response built without money keys (tests assert absence). Non-blocking: GET /api/orders (staff) still returns order totals to EMPLEADO (pre-existing); /login shows the form when only the refresh token is valid (pre-existing).
- L5 — Browser review at 390px found clipped hours inputs, no per-order accept/reject on mobile, one-column KPIs + gap under header; fixed in the polish commit and re-checked in the browser.
