-- Оцінки відповідей. Назовні віддаємо випадковий public_id, щоб чужу відповідь не можна було вгадати.
alter table query_logs add column public_id uuid not null default gen_random_uuid() unique;
-- Уточнення на кшталт «а якщо я на випробувальному?», переписане на самостійне питання.
alter table query_logs add column standalone_question text;
alter table query_logs add column helpful boolean;
create index query_logs_created_at on query_logs (created_at);

-- Лічильники запитів. key містить хеш, а не саму IP-адресу.
create table rate_limits (
  key          text not null,
  window_start timestamptz not null,
  count        int not null default 1,
  primary key (key, window_start)
);
alter table rate_limits enable row level security;
