-- Admin can withdraw a published agreement version, but only while the partner has not signed it.
-- A copy is kept in partner_terms_withdrawn (RLS on, no policies: not readable by anon or signed-in users).
create table if not exists public.partner_terms_withdrawn as select * from public.partner_terms where false;
alter table public.partner_terms_withdrawn enable row level security;

create or replace function public.admin_withdraw_agreement(p_terms uuid)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v_partner uuid; v_version text;
begin
  if not public.is_admin() then return jsonb_build_object('ok', false, 'error', 'admin_only'); end if;
  select partner_id, version into v_partner, v_version from public.partner_terms where id = p_terms;
  if not found then return jsonb_build_object('ok', false, 'error', 'not_found'); end if;
  if exists (select 1 from public.agreement_confirmations where terms_id = p_terms and party = 'partner') then
    return jsonb_build_object('ok', false, 'error', 'partner_signed'); end if;
  insert into public.partner_terms_withdrawn select * from public.partner_terms where id = p_terms;
  delete from public.agreement_confirmations where terms_id = p_terms and party = 'union_vault';
  delete from public.partner_terms where id = p_terms;
  perform public.audit_write('agreement.withdrawn', v_partner, jsonb_build_object('terms_id', p_terms, 'version', v_version));
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.admin_withdraw_agreement(uuid) from public, anon;
grant execute on function public.admin_withdraw_agreement(uuid) to authenticated;
