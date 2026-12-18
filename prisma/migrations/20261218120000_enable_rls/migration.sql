-- Ativa Row Level Security em todas as tabelas do schema public.
--
-- O backend acessa o banco apenas pelo Prisma, com o dono das tabelas (que ignora RLS),
-- então nada muda para a aplicação. Em hospedagens que expõem o schema public por uma API
-- (ex.: Supabase Data API com a chave anon), RLS sem políticas bloqueia esse acesso direto.
-- Novas tabelas devem receber `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` na própria migration.
DO $$
DECLARE
  t record;
BEGIN
  FOR t IN
    SELECT tablename FROM pg_tables WHERE schemaname = 'public'
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
END
$$;
