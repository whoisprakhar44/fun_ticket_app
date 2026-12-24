-- Run this once in Supabase Dashboard -> SQL Editor -> New query.

create table if not exists public.tickets (
    id uuid primary key default gen_random_uuid(),
    ticket_code text unique not null,
    name text not null,
    category text not null,
    severity text not null,
    details text not null,
    compensation text not null,
    status text not null default 'open' check (status in ('open', 'in_progress', 'resolved')),
    email_sent boolean not null default false,
    created_at timestamptz not null default now(),
    resolved_at timestamptz
);

-- Indexes for fast tracking in Supabase Table Editor / queries
create index if not exists tickets_created_at_idx on public.tickets (created_at desc);
create index if not exists tickets_status_idx on public.tickets (status);

-- Keep tickets private: no anon/public policies.
-- Only the server-side Vercel function using SUPABASE_SERVICE_ROLE_KEY can write.
alter table public.tickets enable row level security;
