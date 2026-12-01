create table if not exists reminders (
  id text primary key,
  owner text not null,
  body text not null,
  due_hint text,
  done boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists reminders_owner_idx on reminders (owner, done, created_at desc);

create table if not exists notes (
  id text primary key,
  owner text not null,
  body text not null,
  created_at timestamptz not null default now()
);

create index if not exists notes_owner_idx on notes (owner, created_at desc);

create table if not exists holdings (
  id text primary key,
  owner text not null,
  symbol text not null,
  shares numeric not null,
  created_at timestamptz not null default now()
);

create unique index if not exists holdings_owner_symbol_idx on holdings (owner, symbol);

create table if not exists messages (
  id text primary key,
  owner text not null,
  role text not null,
  body text not null,
  created_at timestamptz not null default now()
);

create index if not exists messages_owner_idx on messages (owner, created_at desc);

create table if not exists pending_actions (
  id text primary key,
  owner text not null,
  kind text not null,
  to_address text not null,
  subject text not null,
  body text not null,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

create index if not exists pending_owner_idx on pending_actions (owner, status, created_at desc);

create table if not exists google_tokens (
  owner text primary key,
  refresh_token text not null,
  updated_at timestamptz not null default now()
);

create table if not exists oauth_states (
  state text primary key,
  owner text not null,
  created_at timestamptz not null default now()
);

create table if not exists briefings (
  owner text primary key,
  heard_on date not null
);
