-- Sapphire Rewards: row-level security, grants and role permissions.
-- Model: the browser (role `authenticated`) can only READ, and only what its app_role allows.
--        All writes are made by server code using the service role or SECURITY DEFINER functions,
--        which re-check permission with the SAME rules as reference/engine/engine.mjs (can()).
--        `anon` has no access to anything.

-- ---------------------------------------------------------------- helpers
create function app.current_role() returns app_role language sql stable security definer set search_path = public as $$
  select role from profiles where user_id = auth.uid() $$;
create function app.current_member_id() returns uuid language sql stable security definer set search_path = public as $$
  select member_id from profiles where user_id = auth.uid() $$;
create function app.has_perm(p text) returns boolean language sql stable security definer set search_path = public as $$
  select app.current_role() = 'super_admin' or exists (select 1 from role_permissions where role = app.current_role() and permission = p) $$;
create function app.is_staff() returns boolean language sql stable as $$ select app.current_role() in ('super_admin', 'management', 'admin') $$;

-- ---------------------------------------------------------------- permissions (identical to engine.mjs ROLE_PERMISSIONS; super_admin implicitly has all)
insert into role_permissions (role, permission) values
  ('management', 'member.edit'), ('management', 'referral.edit'), ('management', 'relationship'), ('management', 'reports'),
  ('management', 'points.submit'), ('management', 'points.approve'), ('management', 'redemption.approve'), ('management', 'redemption.process'),
  ('management', 'campaign.edit'), ('management', 'campaign.approve'), ('management', 'notice'), ('management', 'outbox'),
  ('admin', 'member.edit'), ('admin', 'referral.edit'), ('admin', 'relationship'), ('admin', 'points.submit'), ('admin', 'redemption.process'), ('admin', 'notice'),
  ('marketing', 'campaign.edit'), ('marketing', 'campaign.report'),
  ('member', 'self');
-- Super Administrator only (no rows needed): config, compliance, points.adjust, points.expire, points.reinstate

-- ---------------------------------------------------------------- lock everything down, then open reads selectively
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
  end loop;
end $$;
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from anon;
grant usage on schema app to authenticated;
grant select on all tables in schema public to authenticated;     -- RLS below decides which rows
grant select on member_balances to authenticated;

create policy own_profile        on profiles       for select to authenticated using (user_id = auth.uid() or app.current_role() = 'super_admin');
create policy perms_read         on role_permissions for select to authenticated using (true);

-- people & money: staff see everything; a member sees only their own rows; marketing sees none
create policy members_read       on members        for select to authenticated using (app.is_staff() or id = app.current_member_id());
create policy ledger_read        on ledger_entries for select to authenticated using (app.is_staff() or member_id = app.current_member_id());
create policy redemptions_read   on redemptions    for select to authenticated using (app.is_staff() or member_id = app.current_member_id());
create policy redhist_read       on redemption_history for select to authenticated
  using (app.is_staff() or exists (select 1 from redemptions r where r.id = redemption_id and r.member_id = app.current_member_id()));
create policy referrals_read     on referrals      for select to authenticated using (app.is_staff() or referrer_id = app.current_member_id());
create policy refhist_read       on referral_history for select to authenticated using (app.is_staff());
create policy memberlog_read     on member_log     for select to authenticated using (app.is_staff());
create policy notices_read       on expiry_notices for select to authenticated using (app.is_staff());
create policy consent_read       on consent_events for select to authenticated using (app.is_staff());

-- configuration: rewards/tiers/settings are visible to every signed-in user (portal needs them); drafts hidden from members
create policy rewards_read       on rewards        for select to authenticated using (app.is_staff() or app.current_role() = 'marketing' or approval <> 'Draft');
create policy tiers_read         on tiers          for select to authenticated using (true);
create policy settings_read      on settings       for select to authenticated using (true);
create policy rules_read         on earning_rules  for select to authenticated using (app.is_staff() or app.current_role() = 'marketing');

-- governance: compliance = Super Admin + Management only; sync queue & audit = staff; campaigns = Super Admin, Management, Marketing
create policy compliance_read    on compliance_records for select to authenticated using (app.current_role() in ('super_admin', 'management'));
create policy compliance_hist    on compliance_history for select to authenticated using (app.current_role() in ('super_admin', 'management'));
create policy campaigns_read     on campaigns      for select to authenticated using (app.current_role() in ('super_admin', 'management', 'marketing'));
create policy outbox_read        on sync_outbox    for select to authenticated using (app.is_staff());
create policy webhook_read       on fub_webhook_events for select to authenticated using (app.current_role() = 'super_admin');
create policy audit_read         on audit_log      for select to authenticated using (app.is_staff());
create policy recs_read          on recommendation_state for select to authenticated using (app.is_staff());

-- No INSERT/UPDATE/DELETE policies exist on purpose: writes are service-role / SECURITY DEFINER only.
