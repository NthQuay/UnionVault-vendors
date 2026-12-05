-- Click List: add an opaque per-couple reference so several clicks by the same account can be shown as one row.
-- couple_ref is a short hash of (user id, vendor id): stable for that vendor, meaningless to anyone else, and it
-- does not reveal the account id. Nothing else about what the vendor sees changes.
drop function if exists public.vendor_click_list(int);
create function public.vendor_click_list(p_limit int default 5000)
returns table (clicked_at timestamptz, link text, first_names text, wedding_date text, email_start text, couple_ref text)
language sql stable security definer set search_path = public as $$
  select c.clicked_at, c.link,
         nullif(concat_ws(' & ', nullif(split_part(btrim(coalesce(ev.data->>'partner1', '')), ' ', 1), ''),
                                 nullif(split_part(btrim(coalesce(ev.data->>'partner2', '')), ' ', 1), '')), ''),
         case when (ev.data->>'date') ~ '^\d{4}-\d{2}-\d{2}$' then ev.data->>'date' end,
         case when em.e is not null and position('@' in em.e) > 1 then split_part(em.e, '@', 1) || '@****' end,
         left(md5(c.user_id::text || ':' || c.vendor_id::text), 10)
  from public.partners p
  join public.vendor_clicks c on c.vendor_id = p.vendor_id
  left join public.planner_data ev on ev.user_id = c.user_id and ev.section = 'event'
  left join public.planner_data st on st.user_id = c.user_id and st.section = 'settings'
  left join lateral (select coalesce(nullif(btrim(st.data->>'userEmail'), ''), (select u.email from auth.users u where u.id = c.user_id)) as e) em on true
  where p.user_id = auth.uid() and public.vendor_click_list_access()
    and c.user_id is not null and not c.is_bot
  order by c.clicked_at desc limit least(greatest(p_limit, 1), 5000);
$$;
revoke all on function public.vendor_click_list(int) from public, anon;
grant execute on function public.vendor_click_list(int) to authenticated;
