-- Contact first name for greetings, and a record of when the affiliate was told their agreement is ready.
alter table public.partners add column if not exists contact_first_name text;
alter table public.partner_terms add column if not exists affiliate_notified_at timestamptz;
alter table public.partner_terms_withdrawn add column if not exists affiliate_notified_at timestamptz;

create or replace function public.admin_set_contact_first_name(p_partner uuid, p_name text)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then return jsonb_build_object('ok', false, 'error', 'admin_only'); end if;
  update public.partners set contact_first_name = nullif(left(btrim(coalesce(p_name, '')), 60), '') where id = p_partner;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.admin_set_contact_first_name(uuid, text) from public, anon;
grant execute on function public.admin_set_contact_first_name(uuid, text) to authenticated;

create or replace function public.admin_agreement_copy(p_partner uuid)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare p public.partners; t public.partner_terms;
begin
  if not public.is_admin() then return jsonb_build_object('error', 'admin_only'); end if;
  select * into p from public.partners where id = p_partner;
  if p.id is null then return jsonb_build_object('error', 'not_a_partner'); end if;
  select * into t from public.partner_terms where id = public.current_terms_id(p.id);
  if not found then return jsonb_build_object('error', 'no_agreement', 'partner_name', p.name); end if;
  return jsonb_build_object('partner_id', p.id, 'partner_name', p.name, 'status', public.partner_agreement_status(p.id),
    'started_at', public.partner_agreement_started_at(p.id), 'end_date', p.agreement_end_date,
    'contact_first_name', p.contact_first_name, 'contact_email', p.contact_email, 'notified_at', t.affiliate_notified_at,
    'terms', jsonb_build_object('id', t.id, 'version', t.version, 'title', t.title, 'body_md', t.body_md, 'effective_from', t.effective_from),
    'partner_confirmed_at', (select confirmed_at from public.agreement_confirmations where partner_id = p.id and terms_id = t.id and party = 'partner'),
    'partner_signed_name', (select signed_name from public.agreement_confirmations where partner_id = p.id and terms_id = t.id and party = 'partner'),
    'partner_details', (select signed_details from public.agreement_confirmations where partner_id = p.id and terms_id = t.id and party = 'partner'),
    'union_vault_confirmed_at', (select confirmed_at from public.agreement_confirmations where partner_id = p.id and terms_id = t.id and party = 'union_vault'),
    'union_vault_signed_name', (select signed_name from public.agreement_confirmations where partner_id = p.id and terms_id = t.id and party = 'union_vault'));
end $$;
