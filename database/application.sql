-- Extensión del esquema original. Los IDs enteros y relaciones se conservan.
CREATE TABLE IF NOT EXISTS public.app_sessions (
 token_hash text PRIMARY KEY,
 user_id integer NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
 expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS app_sessions_user_idx ON public.app_sessions(user_id);
CREATE UNIQUE INDEX IF NOT EXISTS files_repository_path_unique ON public.files(repository_id,file_path);
INSERT INTO public.permissions(code) VALUES('view'),('edit'),('manage') ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS public.app_migrations (
 version text PRIMARY KEY,
 applied_at timestamptz NOT NULL DEFAULT now()
);
