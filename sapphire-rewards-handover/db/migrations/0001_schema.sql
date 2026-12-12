-- Sapphire Rewards: core schema (PostgreSQL 15+, written for Supabase)
-- Source of truth for behaviour: reference/engine/engine.mjs + docs/01-business-rules.md
-- Conventions:
--   * Every table has RLS enabled in 0002_rls.sql. No table is readable by `anon`.
--   * All WRITES go through server code (service role) or SECURITY DEFINER functions. The browser never writes tables directly.
--   * "public_id" columns (TS-0001, RF-0001, TX-00001, RD-0001) are the human-friendly ids shown in the UI and used in FUB notes.
--   * The points ledger and audit log are APPEND-ONLY, enforced by triggers (not just by convention).

create schema if not exists app;

-- ---------------------------------------------------------------- enums
create type app_role as enum ('super_admin', 'management', 'admin', 'marketing', 'member');
-- super_admin = Mahesh Khatri, management = Rakhee Khatri, admin = Diksha, marketing = Ali, member = client portal user
create type ledger_type as enum ('earned', 'pending', 'approved', 'redeemed', 'expired', 'reinstated', 'adjustment', 'reversal');

create sequence member_seq; create sequence referral_seq; create sequence ledger_seq; create sequence redemption_seq;
create sequence outbox_seq; create sequence campaign_seq; create sequence rule_seq start 12; create sequence reward_seq start 23;

-- ---------------------------------------------------------------- settings (singleton)
create table settings (
  id               int primary key default 1 check (id = 1),
  program_name     text not null default 'Sapphire Rewards',
  points_per_dollar numeric not null default 100 check (points_per_dollar > 0),
  expiry_months    int not null default 24 check (expiry_months between 12 and 60),
  require_notice   boolean not null default true,       -- hold expiry unless a notice was recorded 30-60 days before
  qualifying       jsonb not null default '{"earn":true,"redeem":true,"reinstate":true,"event":false,"portal":false}',
  rate_change      jsonb,                               -- {rate, effective, reason, status: 'Waiting for approval'|'Approved'}
  updated_at       timestamptz not null default now()
);
insert into settings default values;

-- ---------------------------------------------------------------- people
create table members (
  id               uuid primary key default gen_random_uuid(),
  public_id        text not null unique default ('TS-' || lpad(nextval('member_seq')::text, 4, '0')),
  name             text not null check (length(trim(name)) > 0),
  email            text not null check (email ~ '^\S+@\S+\.\S+$'),
  phone            text not null check (length(regexp_replace(phone, '\D', '', 'g')) >= 10),
  phone_last10     text generated always as (right(regexp_replace(phone, '\D', '', 'g'), 10)) stored,
  joined           date not null default current_date,
  fub_id           text,                                  -- Follow Up Boss person id; blank until matched
  assigned         text not null default 'Diksha' check (assigned in ('Mahesh Khatri', 'Rakhee Khatri', 'Diksha')),
  preferred_channel text not null default 'Email' check (preferred_channel in ('Email', 'SMS', 'WhatsApp', 'Phone call')),
  birthday         text check (birthday ~ '^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'),   -- MM-DD, no year (data minimisation)
  renewal_date     date,                                  -- mortgage renewal, mirrored from FUB
  categories       text[] not null default '{}',          -- Past buyer, Past seller, Mortgage client, Investor, Move-up buyer
  notes            text not null default '',
  consent_email    text not null default 'None' check (consent_email    in ('None', 'Express', 'Implied', 'Withdrawn')),
  consent_sms      text not null default 'None' check (consent_sms      in ('None', 'Express', 'Implied', 'Withdrawn')),
  consent_whatsapp text not null default 'None' check (consent_whatsapp in ('None', 'Express', 'Implied', 'Withdrawn')),
  consent_phone    text not null default 'None' check (consent_phone    in ('None', 'Express', 'Implied', 'Withdrawn')),
  last_engagement  date not null default current_date,
  last_contact     date not null default current_date,
  anonymized_at    timestamptz,                           -- set by the deletion/anonymisation procedure; ledger rows are kept (record retention)
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
-- Duplicate rule from the prototype: same email (case-insensitive) OR same last-10 phone digits = duplicate.
create unique index members_email_uq on members (lower(email)) where anonymized_at is null;
create unique index members_phone_uq on members (phone_last10) where anonymized_at is null;
create unique index members_fub_uq   on members (fub_id) where fub_id is not null and fub_id <> '';

create table profiles (          -- links Supabase Auth users to a role (and, for clients, to their member row)
  user_id      uuid primary key references auth.users (id) on delete restrict,
  role         app_role not null,
  member_id    uuid unique references members (id),
  display_name text not null,
  created_at   timestamptz not null default now(),
  check ((role = 'member') = (member_id is not null))
);
create table role_permissions (role app_role not null, permission text not null, primary key (role, permission));

create table consent_events (    -- [RECOMMENDED, not in prototype] immutable proof of consent for CASL/PIPEDA
  id bigserial primary key, member_id uuid not null references members (id),
  channel text not null check (channel in ('email', 'sms', 'whatsapp', 'phone')),
  status text not null check (status in ('None', 'Express', 'Implied', 'Withdrawn')),
  source text not null, evidence text, recorded_by uuid, recorded_at timestamptz not null default now()
);
create table member_log (
  id bigserial primary key, member_id uuid not null references members (id), log_date date not null default current_date,
  kind text not null check (kind in ('Call', 'WhatsApp', 'Meeting', 'Event', 'Email', 'Learning', 'Portal sign-in')),
  note text not null check (length(trim(note)) > 0), created_by uuid, created_at timestamptz not null default now()
);
create table expiry_notices (
  id bigserial primary key, member_id uuid not null references members (id), notice_date date not null, for_date date not null,
  points int not null, created_by uuid, created_at timestamptz not null default now(),
  unique (member_id, notice_date)                         -- "A notice was already recorded today."
);

-- ---------------------------------------------------------------- compliance register (gates for rules)
create table compliance_records (
  id             text primary key,                        -- CR-01 ... CR-14
  category       text not null,
  line           text not null check (line in ('Real estate', 'Mortgage', 'Both')),
  activity       text not null check (length(trim(activity)) > 0),
  issue          text not null,
  source         text not null default '',
  url            text not null default '',
  approval_required text not null default '',
  reviewer       text not null default '',
  approval_date  date,
  restrictions   text not null default '',
  review_date    date,
  status         text not null default 'Not reviewed' check (status in ('Not reviewed', 'Under review', 'Approved with conditions', 'Approved', 'Not permitted')),
  updated_by     uuid, updated_at timestamptz not null default now(),
  -- An approval must name a professional and a date; conditional approval must list conditions (prototype rule).
  check (status not in ('Approved', 'Approved with conditions') or (length(trim(reviewer)) > 0 and approval_date is not null)),
  check (status <> 'Approved with conditions' or length(trim(restrictions)) > 0)
);
create table compliance_history (   -- [RECOMMENDED] every status change, immutable
  id bigserial primary key, record_id text not null, status text not null, reviewer text, approval_date date, restrictions text,
  evidence_path text, changed_by uuid, changed_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- earning rules, tiers, rewards
create table earning_rules (
  id               text primary key default ('PR-' || lpad(nextval('rule_seq')::text, 2, '0')),
  kind             text not null default 'activity' check (kind in ('activity', 'referral')),
  line             text check (line in ('real-estate', 'mortgage')),          -- for kind = 'referral'
  name             text not null,
  points           int  not null check (points > 0),
  category         text not null check (category in ('Membership', 'Profile', 'Education', 'Community', 'Campaign', 'Referral', 'Mortgage', 'Transaction')),
  eligibility      text not null default '',
  verification     text not null default '',
  requires_approval boolean not null default false,
  max_points       int  not null,
  monthly_limit    int  not null default 0,                                    -- 0 = no limit
  annual_limit     int  not null default 0,
  effective_from   date not null,
  effective_to     date,
  expiry_rule      text not null default 'Program inactivity rule',
  enabled          boolean not null default false,
  gates            text[] not null default '{}',                               -- compliance record ids that must be Approved / Approved with conditions
  check (max_points >= points),
  -- Hard stop from the approved brief: points can NEVER be given for reviews, ratings or testimonials.
  check ((name || ' ' || category) !~* '(review|testimonial|rating)')  -- name+category only: eligibility text may legitimately say "pending legal review"
);
create table tiers (
  position int primary key, name text not null unique, min_points int not null check (min_points >= 0), min_months int not null check (min_months >= 0),
  benefits text not null, benefit_status text not null default 'Illustrative' check (benefit_status in ('Illustrative', 'Approved'))
);
create table rewards (
  id text primary key default ('RW-' || lpad(nextval('reward_seq')::text, 2, '0')),
  name text not null, category text not null, retail_value numeric(10, 2) not null check (retail_value > 0), points int not null check (points > 0),
  description text not null default '', supplier text not null default '', delivery text not null default '',
  stock int not null default 0 check (stock >= 0), available boolean not null default true,
  approval text not null default 'Draft' check (approval in ('Draft', 'Illustrative', 'Approved')),
  terms text not null default '', image_path text
);

-- ---------------------------------------------------------------- referrals
create table referrals (
  id uuid primary key default gen_random_uuid(),
  public_id text not null unique default ('RF-' || lpad(nextval('referral_seq')::text, 4, '0')),
  received date not null default current_date,
  referrer_id uuid not null references members (id),
  name text not null check (length(trim(name)) > 0), email text, phone text,
  category text not null check (category in ('Residential buyer', 'Residential seller', 'Move-up buyer', 'First-time homebuyer', 'Real estate investor', 'Commercial real estate',
                                              'Mortgage purchase', 'Mortgage refinance', 'Mortgage renewal', 'Second mortgage', 'Commercial financing')),
  consent boolean not null check (consent),                                  -- referrer confirmed the person agreed to be contacted; cannot store without it
  consent_verified boolean not null default false,                           -- team confirmed consent with the person
  disclosure boolean not null default false,                                 -- written referrer disclosure on file (mortgage; O. Reg. 407/07)
  source text not null default 'Team entry',
  assigned text not null default 'Diksha' check (assigned in ('Mahesh Khatri', 'Rakhee Khatri', 'Diksha')),
  stage text not null default 'Referral received' check (stage in ('Referral received', 'Consent verification', 'Initial contact', 'Qualified opportunity', 'Consultation scheduled',
                                                                     'Active client', 'Transaction in progress', 'Completed', 'Long-term nurture', 'Closed or declined')),
  follow_up date,
  outcome text not null default 'Open' check (outcome in ('Open', 'Transaction completed', 'Closed without transaction', 'Declined by client', 'Not a fit')),
  fub_ref text not null default '', estimated_value numeric(14, 2) not null default 0,   -- POTENTIAL transaction value, never revenue
  note text not null default '',
  award_ledger_id uuid,                                                      -- set once a referral reward is submitted (one reward per referral)
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (email is not null and email ~ '^\S+@\S+\.\S+$' or length(regexp_replace(coalesce(phone, ''), '\D', '', 'g')) >= 10),
  -- Cannot progress past "Consent verification" until consent is verified (except to close).
  check (consent_verified or stage in ('Referral received', 'Consent verification', 'Closed or declined'))
);
-- No second OPEN referral of the same type for the same person (email or phone).
create unique index referrals_open_email_uq on referrals (category, lower(email)) where stage <> 'Closed or declined' and email is not null;
create unique index referrals_open_phone_uq on referrals (category, phone)       where stage <> 'Closed or declined' and phone is not null;
create table referral_history (id bigserial primary key, referral_id uuid not null references referrals (id), stage text not null, changed_on date not null default current_date, changed_by uuid);

-- ---------------------------------------------------------------- redemptions
create table redemptions (
  id uuid primary key default gen_random_uuid(),
  public_id text not null unique default ('RD-' || lpad(nextval('redemption_seq')::text, 4, '0')),   -- the tracking number members see
  member_id uuid not null references members (id), reward_id text not null references rewards (id),
  reward_name text not null, points int not null check (points > 0), retail_value numeric(10, 2) not null, delivery text not null,
  requested date not null default current_date,
  status text not null default 'Requested' check (status in ('Requested', 'Approved', 'Fulfilled', 'Declined', 'Cancelled')),
  notes text not null default '', fulfilled date, escalated boolean not null default false
);
create unique index redemptions_one_open_uq on redemptions (member_id, reward_id) where status in ('Requested', 'Approved');
create table redemption_history (id bigserial primary key, redemption_id uuid not null references redemptions (id), status text not null, changed_on date not null default current_date, changed_by uuid, who text);

-- ---------------------------------------------------------------- THE LEDGER (append-only)
create table ledger_entries (
  id            uuid primary key default gen_random_uuid(),
  public_id     text not null unique default ('TX-' || lpad(nextval('ledger_seq')::text, 5, '0')),
  member_id     uuid not null references members (id),
  entry_date    date not null default current_date,
  type          ledger_type not null,
  points        int  not null,                  -- signed. 'pending' is positive but does NOT count toward balance until approved
  before_balance int not null,                  -- filled by trigger
  after_balance  int not null,                  -- filled by trigger; trigger rejects < 0
  rule_id       text references earning_rules (id),
  category      text,
  source        text not null default '',
  description   text not null default '',
  award_key     text,                           -- member_id|rule_id|lower(reference): duplicate-award guard (see award function)
  ref_entry_id  uuid references ledger_entries (id),      -- approved/declined/reversal -> the entry it decides or offsets
  expired_entry_id uuid references ledger_entries (id),   -- reinstated -> the expiry it reverses (partly or fully)
  redemption_id uuid references redemptions (id),
  referral_id   uuid references referrals (id),
  actor_id      uuid, actor_name text not null,
  expiry_info   text not null default 'Not applicable',
  idempotency_key text unique,                  -- [RECOMMENDED] client/job-supplied key so a retried request never double-posts
  created_at    timestamptz not null default now()
);
create index ledger_member_idx on ledger_entries (member_id, entry_date, created_at);
create index ledger_ref_idx on ledger_entries (ref_entry_id);
alter table referrals add constraint referrals_award_fk foreign key (award_ledger_id) references ledger_entries (id);

-- Append-only: nothing is ever updated or deleted. Corrections are NEW offsetting entries.
create function app.forbid_mutation() returns trigger language plpgsql as $$
begin raise exception '% is append-only: % is not allowed. Post a correcting entry instead.', tg_table_name, tg_op using errcode = 'restrict_violation'; end $$;
create trigger ledger_no_update before update or delete or truncate on ledger_entries for each statement execute function app.forbid_mutation();
create trigger ledger_no_update_row before update or delete on ledger_entries for each row execute function app.forbid_mutation();

-- Computes before/after under a per-member advisory lock and rejects a negative balance.
create function app.ledger_guard() returns trigger language plpgsql as $$
declare bal int;
begin
  perform pg_advisory_xact_lock(hashtextextended(new.member_id::text, 0));
  select coalesce(sum(points), 0) into bal from ledger_entries where member_id = new.member_id and type <> 'pending';
  new.before_balance := bal;
  new.after_balance  := bal + case when new.type = 'pending' then 0 else new.points end;
  if new.after_balance < 0 then
    raise exception 'This would take the balance below zero (% points available).', bal using errcode = 'check_violation';
  end if;
  if new.type in ('approved', 'reversal') and new.ref_entry_id is null then raise exception '% entries must reference the entry they decide or offset.', new.type; end if;
  if new.type = 'reinstated' and new.expired_entry_id is null then raise exception 'Reinstated entries must reference the expired entry.'; end if;
  if new.type = 'expired' and new.points >= 0 then raise exception 'Expiry entries must be negative.'; end if;
  if new.type in ('earned', 'pending', 'approved', 'reinstated') and new.points <= 0 then raise exception '% entries must be positive.', new.type; end if;
  if new.type = 'redeemed' and new.points >= 0 then raise exception 'Redeemed entries must be negative.'; end if;
  if new.type = 'adjustment' and new.points = 0 then raise exception 'Adjustments must be a non-zero whole number.'; end if;
  if new.expiry_info = 'Not applicable' and new.points > 0 and new.type <> 'pending' then
    new.expiry_info := 'Lapses after ' || (select expiry_months from settings) || ' months with no qualifying activity';
  end if;
  return new;
end $$;
create trigger ledger_guard before insert on ledger_entries for each row execute function app.ledger_guard();

create view member_balances with (security_invoker = true) as
  select member_id, coalesce(sum(points) filter (where type <> 'pending'), 0)::int as available from ledger_entries group by member_id;

-- ---------------------------------------------------------------- campaigns (plan & draft only; the system never sends)
create table campaigns (
  id text primary key default ('CM-' || lpad(nextval('campaign_seq')::text, 2, '0')),
  name text not null, objective text not null default '', segment text not null, channel text not null check (channel in ('Email', 'WhatsApp', 'SMS', 'Telephone follow-up')),
  trigger_desc text not null default '', schedule_desc text not null default '', message text not null, consent_requirement text not null,
  status text not null default 'Draft' check (status in ('Draft', 'Pending approval', 'Approved')),
  metrics jsonb, updated_by uuid, updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- Follow Up Boss sync
create table sync_outbox (
  id uuid primary key default gen_random_uuid(),
  public_id text not null unique default ('SYNC-' || lpad(nextval('outbox_seq')::text, 4, '0')),
  created date not null default current_date,
  member_id uuid references members (id),
  kind text not null, detail text not null,
  payload jsonb not null default '{}',
  idempotency_key text not null unique,        -- e.g. 'enrol:<member_id>', 'redeem:<redemption_id>'; a retry can never double-tag
  status text not null default 'Held for approval' check (status in ('Held for approval', 'Approved', 'Sent', 'Failed', 'Parked', 'Rejected')),
  attempts int not null default 0, last_error text, next_attempt_at timestamptz, decided_by uuid, decided_at timestamptz, sent_at timestamptz
);
create table fub_webhook_events (
  id bigserial primary key, fub_event_id text unique, event text not null, payload jsonb not null,
  signature_ok boolean not null, received_at timestamptz not null default now(), processed_at timestamptz, error text
);

-- ---------------------------------------------------------------- recommendations state + audit
create table recommendation_state (
  key text primary key,                         -- '<member public_id>:<kind>' e.g. TS-0007:renewal
  state text not null default 'Open' check (state in ('Open', 'Done', 'Dismissed')), action text, note text, reason text, decided_on date, who text
);
create table audit_log (
  id bigserial primary key, at timestamptz not null default now(), actor_id uuid, actor_name text not null,
  action text not null, entity text, entity_id text, before jsonb, after jsonb, request_id text, ip inet
);
create trigger audit_no_mutation_row before update or delete on audit_log for each row execute function app.forbid_mutation();
create trigger audit_no_truncate before truncate on audit_log for each statement execute function app.forbid_mutation();
create trigger consent_no_mutation_row before update or delete on consent_events for each row execute function app.forbid_mutation();
create trigger compliance_hist_no_mutation before update or delete on compliance_history for each row execute function app.forbid_mutation();

-- ---------------------------------------------------------------- rule-gating invariants
-- A rule can be enabled only when every gate record is Approved / Approved with conditions.
-- Duplicate-award guard: the same member|rule|reference may not be awarded twice while an earlier award is still "live"
-- (i.e. not reversed/declined). A partial unique index cannot see later reversals, so this is a trigger.
create function app.award_dedupe() returns trigger language plpgsql as $$
begin
  if new.award_key is null or new.type not in ('earned', 'pending') then return new; end if;
  if exists (
    select 1 from ledger_entries e
    where e.award_key = new.award_key and e.type in ('earned', 'pending')
      and not exists (select 1 from ledger_entries r where r.ref_entry_id = e.id and r.type = 'reversal')
      and not exists (select 1 from ledger_entries a join ledger_entries r on r.ref_entry_id = a.id and r.type = 'reversal' where a.ref_entry_id = e.id)
  ) then
    raise exception 'Duplicate: these points were already awarded or are waiting for approval.';
  end if;
  return new;
end $$;
create index ledger_award_key_idx on ledger_entries (award_key) where award_key is not null;
create trigger ledger_award_dedupe before insert on ledger_entries for each row execute function app.award_dedupe();

create function app.gates_cleared(gates text[]) returns boolean language sql stable as $$
  select not exists (select 1 from unnest(gates) g where coalesce((select status from compliance_records where id = g), 'Not reviewed') not in ('Approved', 'Approved with conditions'))
$$;
create function app.rule_gate_guard() returns trigger language plpgsql as $$
begin
  if new.enabled and not app.gates_cleared(new.gates) then
    raise exception 'Blocked by compliance: rule % cannot be enabled until its compliance records are approved.', new.id using errcode = 'check_violation';
  end if;
  -- New referral / transaction / mortgage rules are born disabled and gated (prototype behaviour)
  if tg_op = 'INSERT' and new.category in ('Referral', 'Transaction', 'Mortgage') then
    new.enabled := false;
    if cardinality(new.gates) = 0 then new.gates := array[case when new.category = 'Mortgage' then 'CR-02' else 'CR-01' end]; end if;
  end if;
  return new;
end $$;
create trigger rule_gate_guard before insert or update on earning_rules for each row execute function app.rule_gate_guard();
-- Changing a compliance record to a non-cleared status switches OFF every dependent rule.
create function app.compliance_cascade() returns trigger language plpgsql as $$
begin
  update earning_rules set enabled = false where enabled and not app.gates_cleared(gates);
  insert into compliance_history (record_id, status, reviewer, approval_date, restrictions, changed_by) values (new.id, new.status, new.reviewer, new.approval_date, new.restrictions, new.updated_by);
  return new;
end $$;
create trigger compliance_cascade after insert or update on compliance_records for each row execute function app.compliance_cascade();

-- Tiers must be monotonic.
create function app.tier_guard() returns trigger language plpgsql as $$
begin
  if exists (select 1 from tiers t where t.position < new.position and t.min_points > new.min_points)
     or exists (select 1 from tiers t where t.position > new.position and t.min_points < new.min_points) then
    raise exception 'Tier requirements must increase from one tier to the next.'; end if;
  return new;
end $$;
create trigger tier_guard before insert or update on tiers for each row execute function app.tier_guard();

create function app.touch_updated_at() returns trigger language plpgsql as $$ begin new.updated_at := now(); return new; end $$;
create trigger members_touch before update on members for each row execute function app.touch_updated_at();
create trigger referrals_touch before update on referrals for each row execute function app.touch_updated_at();
