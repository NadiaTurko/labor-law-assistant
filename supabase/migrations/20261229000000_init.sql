create extension if not exists vector;

create table laws (
  id            bigint generated always as identity primary key,
  slug          text not null unique,
  number        text not null,
  title         text not null,
  source_url    text not null,
  revision_date date not null,
  updated_at    timestamptz not null default now()
);

-- Один рядок = стаття або її частина в певній редакції. Старі редакції не видаляємо,
-- а закриваємо через valid_to, щоб бот міг відповісти «як було на дату».
create table chunks (
  id           bigint generated always as identity primary key,
  law_id       bigint not null references laws (id) on delete cascade,
  kind         text not null check (kind in ('article', 'provision')),
  unit_key     text not null,
  part_index   int  not null default 0,
  label        text not null,
  title        text not null,
  chapter      text,
  anchor       text,
  content      text not null,
  notes        text[] not null default '{}',
  content_hash text not null,
  -- voyage-4, 1024 виміри. Порожній, доки не запущено етап embeddings.
  embedding    vector(1024),
  -- Словника української в Postgres немає, тому 'simple': без зведення до основи слова.
  search       tsvector generated always as (
                 setweight(to_tsvector('simple', label || ' ' || title), 'A') ||
                 setweight(to_tsvector('simple', content), 'B')
               ) stored,
  -- Для першого завантаження це дата редакції, а не дата, коли норма з'явилася.
  valid_from   date not null,
  valid_to     date,
  check (valid_to is null or valid_to >= valid_from)
);

create unique index chunks_current_key on chunks (law_id, unit_key, part_index) where valid_to is null;
create index chunks_search on chunks using gin (search);
-- Індексу для векторів навмисно немає: на кількох сотнях рядків точний перебір
-- швидкий і нічого не пропускає, на відміну від HNSW.

create table query_logs (
  id            bigint generated always as identity primary key,
  question      text not null,
  chunk_ids     bigint[] not null default '{}',
  answer        text,
  refused       boolean not null default false,
  model         text,
  input_tokens  int,
  output_tokens int,
  cost_usd      numeric(10, 6),
  latency_ms    int,
  created_at    timestamptz not null default now()
);

-- До бази ходить лише сервер. RLS без політик закриває таблиці для публічного ключа Supabase.
alter table laws enable row level security;
alter table chunks enable row level security;
alter table query_logs enable row level security;

create function match_chunks(
  query_embedding vector(1024),
  match_count int default 5,
  on_date date default current_date
)
returns table (chunk_id bigint, similarity double precision)
language sql stable
as $$
  select id, 1 - (embedding <=> query_embedding)
  from chunks
  where embedding is not null
    and valid_from <= on_date
    and (valid_to is null or valid_to > on_date)
  order by embedding <=> query_embedding
  limit match_count;
$$;
