-- Eventos da página pessoal. Rode uma vez no SQL Editor do seu Supabase.
-- A chave pública (anon) só consegue inserir: não lê, não altera e não apaga.
create table public.pagina_eventos (
  id bigint generated always as identity primary key,
  criado_em timestamptz not null default now(),
  evento text not null check (evento in ('visita', 'viu_rastreamento', 'clique_whatsapp', 'tempo_area')),
  visitante text not null check (char_length(visitante) <= 8),
  visita integer not null check (visita between 1 and 100000),
  origem text not null check (char_length(origem) <= 80),
  aparelho text not null check (char_length(aparelho) <= 40),
  codigo text not null check (char_length(codigo) <= 100),
  -- só no evento 'tempo_area': aba, segundos nela e quanto foi visto (%)
  area text check (area in ('perfil', 'rastreamento', 'demanda', 'comercial')),
  segundos integer check (segundos between 1 and 86400),
  visto integer check (visto between 0 and 100)
);

alter table public.pagina_eventos enable row level security;

revoke all on public.pagina_eventos from anon, authenticated;
grant insert (evento, visitante, visita, origem, aparelho, codigo, area, segundos, visto)
  on public.pagina_eventos to anon;

create policy "pagina grava eventos" on public.pagina_eventos
  for insert to anon with check (true);

-- A política de privacidade promete apagar os registros depois de 180 dias.
-- Precisa da extensão pg_cron (Database > Extensions). Roda todo dia às 4h.
create extension if not exists pg_cron;
select cron.schedule('apagar-eventos-antigos', '0 4 * * *',
  $$delete from public.pagina_eventos where criado_em < now() - interval '180 days'$$);
