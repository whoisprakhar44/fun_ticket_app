-- Run this in Supabase Dashboard -> SQL Editor -> New query.

create table if not exists public.users (
    id uuid primary key default gen_random_uuid(),
    username text not null,
    display_name text not null,
    email text,
    password_hash text not null,
    role text not null default 'vip' check (role in ('vip', 'admin')),
    created_at timestamptz not null default now()
);

alter table public.users
    add column if not exists email text;

create unique index if not exists users_username_lower_idx
    on public.users (lower(username));

alter table public.users enable row level security;

create table if not exists public.tickets (
    id uuid primary key default gen_random_uuid(),
    ticket_code text unique not null,
    user_id uuid references public.users(id) on delete set null,
    name text not null,
    category text not null,
    severity text not null,
    details text not null,
    compensation text not null,
    status text not null default 'open' check (status in ('open', 'in_progress', 'resolved')),
    admin_note text,
    email_sent boolean not null default false,
    created_at timestamptz not null default now(),
    resolved_at timestamptz
);

alter table public.tickets
    add column if not exists user_id uuid references public.users(id) on delete set null,
    add column if not exists admin_note text;

-- Indexes for fast tracking in Supabase Table Editor / API queries
create index if not exists tickets_created_at_idx on public.tickets (created_at desc);
create index if not exists tickets_status_idx on public.tickets (status);
create index if not exists tickets_user_id_created_at_idx on public.tickets (user_id, created_at desc);

-- Keep tables private: no anon/public policies.
-- Only server-side Vercel functions using SUPABASE_SERVICE_ROLE_KEY can read/write.
alter table public.tickets enable row level security;
