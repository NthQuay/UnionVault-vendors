-- Click List for vendors with a signed agreement: first names, wedding date and the part of the email before the @.
-- The domain never leaves the database. Only for the vendor's own clicks, only if click_list_enabled and the partner
-- has accepted the current terms. (Depends on partner_has_accepted_current_terms() from the main repo.)
alter table public.partners add column if not exists click_list_enabled boolean not null default false;
update public.partners set click_list_enabled = true where code = 'storyline';   -- agreed with Ben

create or replace function public.vendor_click_list_access()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select p.click_list_enabled and p.active and p.vendor_id is not null
                          and public.partner_has_accepted_current_terms(p.id)
                     from public.partners p where p.user_id = auth.uid()), false);
$$;

create or replace function public.vendor_click_list(p_limit int default 5000)
returns table (clicked_at timestamptz, link text, first_names text, wedding_date text, email_start text)
language sql stable security definer set search_path = public as $$
  select c.clicked_at, c.link,
         nullif(concat_ws(' & ', nullif(split_part(btrim(coalesce(ev.data->>'partner1', '')), ' ', 1), ''),
                                 nullif(split_part(btrim(coalesce(ev.data->>'partner2', '')), ' ', 1), '')), ''),
         case when (ev.data->>'date') ~ '^\d{4}-\d{2}-\d{2}$' then ev.data->>'date' end,
         case when em.e is not null and position('@' in em.e) > 1 then split_part(em.e, '@', 1) || '@****' end
  from public.partners p
  join public.vendor_clicks c on c.vendor_id = p.vendor_id
  left join public.planner_data ev on ev.user_id = c.user_id and ev.section = 'event'
  left join public.planner_data st on st.user_id = c.user_id and st.section = 'settings'
  left join lateral (select coalesce(nullif(btrim(st.data->>'userEmail'), ''), (select u.email from auth.users u where u.id = c.user_id)) as e) em on true
  where p.user_id = auth.uid() and public.vendor_click_list_access()
    and c.user_id is not null and not c.is_bot
  order by c.clicked_at desc limit least(greatest(p_limit, 1), 5000);
$$;
revoke all on function public.vendor_click_list_access(), public.vendor_click_list(int) from public, anon;
grant execute on function public.vendor_click_list_access(), public.vendor_click_list(int) to authenticated;
