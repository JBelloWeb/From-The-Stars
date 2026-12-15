-- Fase 3 · El trigger que recalcula el estado del libro corre como su dueño.
-- Al borrar una cuenta, Auth (rol supabase_auth_admin, sin permisos sobre public.libros) borra en
-- cascada las lecturas y el trigger fallaba con "permission denied for table libros".
-- Es seguro como security definer: solo escribe `estado` (derivado, sin datos del usuario) del
-- libro de una lectura que RLS ya dejó insertar, cambiar o borrar.

alter function public.lecturas_recalcular_estado() security definer;
revoke execute on function public.lecturas_recalcular_estado() from public, anon, authenticated;
