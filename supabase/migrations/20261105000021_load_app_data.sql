-- One round trip instead of 25: every table of an organization as a single JSON object, with the same windows and sort
-- order the panel used to ask for table by table. It runs with the caller's rights (security invoker): a signed-in user
-- is still filtered by row level security, and the service role is filtered by the organization passed in.
create function public.load_app_data(p_org uuid, p_from_date date, p_from_month text) returns jsonb
language sql stable
set search_path = ''
as $$
  select jsonb_build_object(
    'core.clubs', coalesce((select jsonb_agg(to_jsonb(t) order by t.created_at, t.id) from core.clubs t where t.organization_id = p_org), '[]'::jsonb),
    'core.club_closures', coalesce((select jsonb_agg(to_jsonb(t) order by t.starts_on, t.id) from core.club_closures t where t.organization_id = p_org), '[]'::jsonb),
    'core.teachers', coalesce((select jsonb_agg(to_jsonb(t) order by t.created_at, t.id) from core.teachers t where t.organization_id = p_org), '[]'::jsonb),
    'core.teacher_clubs', coalesce((select jsonb_agg(to_jsonb(t) order by t.teacher_id, t.club_id) from core.teacher_clubs t where t.organization_id = p_org), '[]'::jsonb),
    'core.billing_accounts', coalesce((select jsonb_agg(to_jsonb(t) order by t.name, t.id) from core.billing_accounts t where t.organization_id = p_org), '[]'::jsonb),
    'core.students', coalesce((select jsonb_agg(to_jsonb(t) order by t.created_at, t.first_name, t.id) from core.students t where t.organization_id = p_org), '[]'::jsonb),
    'core.student_clubs', coalesce((select jsonb_agg(to_jsonb(t) order by t.student_id, t.club_id) from core.student_clubs t where t.organization_id = p_org), '[]'::jsonb),
    'payments.age_segments', coalesce((select jsonb_agg(to_jsonb(t) order by t.min_age, t.id) from payments.age_segments t where t.organization_id = p_org), '[]'::jsonb),
    'payments.individual_rates', coalesce((select jsonb_agg(to_jsonb(t) order by t.segment_id, t.classes_per_week) from payments.individual_rates t where t.organization_id = p_org), '[]'::jsonb),
    'payments.pack_offers', coalesce((select jsonb_agg(to_jsonb(t) order by t.name, t.id) from payments.pack_offers t where t.organization_id = p_org), '[]'::jsonb),
    'payments.course_rates', coalesce((select jsonb_agg(to_jsonb(t) order by t.segment_id) from payments.course_rates t where t.organization_id = p_org), '[]'::jsonb),
    'payments.billing_settings', coalesce((select jsonb_agg(to_jsonb(t)) from payments.billing_settings t where t.organization_id = p_org), '[]'::jsonb),
    'payments.extra_rates', coalesce((select jsonb_agg(to_jsonb(t)) from payments.extra_rates t where t.organization_id = p_org), '[]'::jsonb),
    'payments.teacher_pay_rates', coalesce((select jsonb_agg(to_jsonb(t) order by t.category) from payments.teacher_pay_rates t where t.organization_id = p_org), '[]'::jsonb),
    'classes.settings', coalesce((select jsonb_agg(to_jsonb(t)) from classes.settings t where t.organization_id = p_org), '[]'::jsonb),
    'classes.groups', coalesce((select jsonb_agg(to_jsonb(t) order by t.name, t.id) from classes.groups t where t.organization_id = p_org), '[]'::jsonb),
    'classes.group_members', coalesce((select jsonb_agg(to_jsonb(t) order by t.group_id, t.student_id) from classes.group_members t where t.organization_id = p_org), '[]'::jsonb),
    'classes.courses', coalesce((select jsonb_agg(to_jsonb(t) order by t.starts_on, t.id) from classes.courses t where t.organization_id = p_org), '[]'::jsonb),
    'classes.course_enrollments', coalesce((select jsonb_agg(to_jsonb(t) order by t.course_id, t.student_id) from classes.course_enrollments t where t.organization_id = p_org), '[]'::jsonb),
    'classes.sessions', coalesce((select jsonb_agg(to_jsonb(t) order by t.date, t.start_time, t.id) from classes.sessions t where t.organization_id = p_org and t.date >= p_from_date), '[]'::jsonb),
    'classes.session_attendees', coalesce((select jsonb_agg(to_jsonb(t) order by t.session_id, t.student_id) from classes.session_attendees t join classes.sessions s on s.id = t.session_id where t.organization_id = p_org and s.date >= p_from_date), '[]'::jsonb),
    'payments.rate_overrides', coalesce((select jsonb_agg(to_jsonb(t) order by t.from_month, t.id) from payments.rate_overrides t where t.organization_id = p_org), '[]'::jsonb),
    'payments.payments', coalesce((select jsonb_agg(to_jsonb(t) order by t.created_at, t.id) from payments.payments t where t.organization_id = p_org and t.month >= p_from_month), '[]'::jsonb),
    'payments.teacher_settlements', coalesce((select jsonb_agg(to_jsonb(t) order by t.month, t.id) from payments.teacher_settlements t where t.organization_id = p_org and t.month >= p_from_month), '[]'::jsonb),
    'payments.extra_charges', coalesce((select jsonb_agg(to_jsonb(t) order by t.month, t.id) from payments.extra_charges t where t.organization_id = p_org and t.month >= p_from_month), '[]'::jsonb)

  )
$$;
revoke all on function public.load_app_data(uuid, date, text) from public, anon;
grant execute on function public.load_app_data(uuid, date, text) to authenticated, service_role;
