-- Eventos da página pessoal. Rode uma vez no SQL Editor do seu Supabase.
-- A chave pública (anon) só consegue inserir: não lê, não altera e não apaga.
create table public.pagina_eventos (
  id bigint generated always as identity primary key,
  criado_em timestamptz not null default now(),
  evento text not null check (evento in ('visita', 'viu_rastreamento', 'clique_whatsapp')),
  visitante text not null check (char_length(visitante) <= 8),
  visita integer not null check (visita between 1 and 100000),
  origem text not null check (char_length(origem) <= 80),
  aparelho text not null check (char_length(aparelho) <= 40),
  codigo text not null check (char_length(codigo) <= 100)
);

alter table public.pagina_eventos enable row level security;

revoke all on public.pagina_eventos from anon, authenticated;
grant insert (evento, visitante, visita, origem, aparelho, codigo)
  on public.pagina_eventos to anon;

create policy "pagina grava eventos" on public.pagina_eventos
  for insert to anon with check (true);
