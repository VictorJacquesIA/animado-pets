# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev          # Development server on http://localhost:3000
npm run build        # Production build
npm run type-check   # tsc --noEmit (run before committing)
npm run lint         # ESLint
npm run lint:fix     # ESLint with auto-fix
npm run format       # Prettier write
```

There are no automated tests. Type-check (`npm run type-check`) is the primary correctness gate.

## Architecture

**Next.js 14 App Router** with three route groups that enforce distinct auth levels:

| Route group | Protection | Supabase client |
|---|---|---|
| `app/(public)/` | None | `createClient()` (anon) |
| `app/(auth)/dashboard/` | Any logged-in user | `createClient()` |
| `app/(admin)/admin/` | `is_admin()` RPC = true | `createServiceClient()` (service role) |

Middleware (`middleware.ts`) handles `/dashboard` and `/painel` routes. The `/admin` prefix is **not** covered by middleware — it is protected by a double-check in `app/(admin)/admin/layout.tsx` via `supabase.rpc("is_admin")`.

### Supabase clients

Always pick the right client:
- `createClient()` from `lib/supabase/server.ts` — respects RLS, uses session cookies. Use in Server Components, Route Handlers, Server Actions where the current user's identity matters.
- `createServiceClient()` from `lib/supabase/server.ts` — bypasses RLS entirely, no cookies. Use only in admin actions, webhooks, cron jobs.
- `createBrowserClient()` from `lib/supabase/client.ts` — browser-only, for Client Components that need real-time or auth state.

### Server Actions pattern

All Server Actions use React 18's `useFormState` (NOT React 19's `useActionState`) paired with `useTransition`:

```typescript
// Signature (server file, "use server")
export async function myAction(
  _prev: MyState,
  formData: FormData
): Promise<MyState>

// Client usage
const [state, dispatch] = useFormState(myAction, { success: false });
const [isPending, startTransition] = useTransition();
const wrappedDispatch = (fd: FormData) => startTransition(() => dispatch(fd));
```

Every Server Action that writes data must insert into `audit_logs` with `ip: null`:
```typescript
await supabase.from("audit_logs").insert({
  user_id: userId,
  acao: "description",
  tabela: "affected_table",
  ip: null,
});
```

### Database types

`types/database.ts` is the hand-maintained single source of truth for all DB types — it is **not** auto-generated. When adding migrations, update this file manually:
- Add `Row`, `Insert`, `Update` types for new tables
- Make nullable columns optional in `Insert` types (use `Omit<Row, "col"> & { col?: T }`)
- Update the `Database` type's `Tables` map
- Update the `Enums` map

### Migrations

Migrations live in `supabase/migrations/` numbered `001_` through `007_` (current). Apply via Supabase SQL Editor or `supabase db push`. Each migration comment header states its dependencies. The `set_updated_at()` trigger function is defined in `001_schema.sql` and reused in later migrations.

Key constraint: PostgreSQL cannot drop enum values. To remove an enum value: update rows → create new enum type → `ALTER COLUMN ... TYPE new_enum USING col::text::new_enum` → `DROP TYPE old_enum` → `ALTER TYPE new_enum RENAME TO old_enum`.

### Admin panel

The admin panel (`/admin/*`) uses `createServiceClient()` for all DB operations. Admin Server Actions follow the naming convention `admin<Action>` and live in colocated `actions.ts` files next to their pages.

### RLS model

- Users access only their own rows (`auth.uid() = user_id/owner_id`)
- Admins bypass RLS via the `is_admin()` Postgres function (checks `app_metadata.role = 'admin'` in the JWT)
- `createServiceClient()` bypasses RLS at the client level — use only when RLS cannot be relied upon

### Design system

Custom Tailwind tokens (do not use generic Tailwind colors for brand elements):
- `text-dark` / `bg-dark` → `#2D1B2E` (primary text/backgrounds)
- `text-pink` / `bg-pink` → `#FF1D8E` (CTAs, active states)
- `text-green` / `bg-green/10` → `#4CAF7D` (success states)
- `font-heading` → Fredoka, `font-sans` / `font-body` → Outfit

### Business logic

- **Multa por cancelamento**: `lib/assinaturas/multa.ts` — `calcularMulta(assinatura)` returns R$ penalty for early cancellation. Formula: `meses_restantes × valor_por_envio × 0.5`. Import this wherever cancellation is handled.
- **Próximo ciclo de entrega**: Day 20 of current month; if `today.getDate() >= 20`, next cycle is next month. Ciclo stored as `YYYY-MM-01`.
- **Créditos de envio**: mensal = 1, semestral = 6, anual = 12. Tracked via `creditos_envio` / `creditos_usados` on `assinaturas`.
- **conta_status** on `profiles`: `'pendente'` = pre-registered without password, `'ativa'` = password set.

### Integrations

- **Mercado Pago**: `lib/mp/client.ts`. Webhook at `/api/webhooks/mercadopago`.
- **Bling ERP**: OAuth2 tokens stored in `bling_tokens` table (singleton). Client in `lib/bling/`. Webhook at `/api/webhooks/bling`.
- **Email**: `lib/email.ts` via SMTP (Resend). Returns HTML strings; call `sendEmail()` to dispatch.
- **API Keys**: External integrations authenticate via `api_keys` table. Keys stored as SHA-256 hash + 16-char prefix. Full key shown only once on creation (`ap_live_` prefix + 32 hex bytes).
- **config_integracoes** table: admin-editable key/value store for runtime credentials (MP tokens, Bling secrets, WhatsApp config).

### Known pre-existing TypeScript errors

The following files have TypeScript errors that predate the current work and should **not** be fixed unless explicitly tasked:
- `app/(public)/assinar/page.tsx`
- `app/api/cron/atualiza-lista/route.ts`
- `app/api/mp/criar-assinatura/route.ts`
- `app/api/webhooks/bling/route.ts`
- `lib/bling/pedidos.ts`
