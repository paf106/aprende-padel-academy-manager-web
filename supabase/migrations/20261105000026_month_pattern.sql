-- Months are 01 to 12: the previous pattern accepted 2026-13. (The same loop in the migration before matched nothing:
-- a backslash is the escape character of LIKE.)
do $$
declare
  c record;
begin
  for c in
    select conrelid::regclass as tbl, conname, pg_get_constraintdef(oid) as def
    from pg_constraint
    where contype = 'c' and position('d{4}-' in pg_get_constraintdef(oid)) > 0
  loop
    execute format('alter table %s drop constraint %I', c.tbl, c.conname);
    execute format(
      'alter table %s add constraint %I %s',
      c.tbl, c.conname, replace(c.def, '\d{4}-\d{2}', '\d{4}-(0[1-9]|1[0-2])')
    );
  end loop;
end $$;
