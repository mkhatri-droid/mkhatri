\set ON_ERROR_STOP off
insert into auth.users values ('00000000-0000-0000-0000-0000000000a1'),('00000000-0000-0000-0000-0000000000b1'),('00000000-0000-0000-0000-0000000000c1'),('00000000-0000-0000-0000-0000000000d1');
insert into members (id,name,email,phone) values ('11111111-1111-1111-1111-111111111111','A Test','a@x.test','4165550001'),('22222222-2222-2222-2222-222222222222','B Test','b@x.test','4165550002');
insert into profiles values ('00000000-0000-0000-0000-0000000000a1','member','11111111-1111-1111-1111-111111111111','A',now()),('00000000-0000-0000-0000-0000000000b1','member','22222222-2222-2222-2222-222222222222','B',now()),('00000000-0000-0000-0000-0000000000c1','super_admin',null,'Mahesh',now()),('00000000-0000-0000-0000-0000000000d1','marketing',null,'Ali',now());
\echo == earn 500
insert into ledger_entries (member_id,type,points,actor_name,before_balance,after_balance) values ('11111111-1111-1111-1111-111111111111','earned',500,'t',0,0);
select type,points,before_balance,after_balance from ledger_entries;
\echo == overdraw should FAIL
insert into ledger_entries (member_id,type,points,actor_name,before_balance,after_balance) values ('11111111-1111-1111-1111-111111111111','redeemed',-600,'t',0,0);
\echo == redeem 200 ok
insert into ledger_entries (member_id,type,points,actor_name,before_balance,after_balance) values ('11111111-1111-1111-1111-111111111111','redeemed',-200,'t',0,0);
select * from member_balances;
\echo == UPDATE should FAIL
update ledger_entries set points=9999;
\echo == DELETE should FAIL
delete from ledger_entries;
\echo == enable gated rule PR-07 should FAIL
update earning_rules set enabled=true where id='PR-07';
\echo == approve CR-01 w/o reviewer should FAIL
update compliance_records set status='Approved' where id='CR-01';
\echo == approve CR-01 properly, enable PR-07 OK, then revoke -> cascade disables
update compliance_records set status='Approved', reviewer='Lawyer X', approval_date='2026-12-12' where id='CR-01';
update earning_rules set enabled=true where id='PR-07';
select enabled from earning_rules where id='PR-07';
update compliance_records set status='Not permitted' where id='CR-01';
select enabled from earning_rules where id='PR-07';
\echo == banned rule name FAIL
insert into earning_rules (name,points,category,max_points,effective_from) values ('Google review',100,'Community',100,'2026-01-01');
\echo == audit_log update FAIL
insert into audit_log (actor_name,action) values ('t','x');
update audit_log set action='z';
\echo == RLS as member A
set role authenticated; set request.jwt.claim.sub='00000000-0000-0000-0000-0000000000a1';
select 'members seen', count(*) from members; select 'ledger seen', count(*) from ledger_entries; select 'compliance seen', count(*) from compliance_records;
insert into ledger_entries (member_id,type,points,actor_name,before_balance,after_balance) values ('11111111-1111-1111-1111-111111111111','earned',99999,'x',0,0);
\echo == RLS as marketing
set request.jwt.claim.sub='00000000-0000-0000-0000-0000000000d1';
select 'members seen', count(*) from members; select 'ledger seen', count(*) from ledger_entries; select 'campaigns', count(*) from campaigns;
\echo == RLS as super_admin
set request.jwt.claim.sub='00000000-0000-0000-0000-0000000000c1';
select 'members seen', count(*) from members; select 'ledger seen', count(*) from ledger_entries; select 'compliance', count(*) from compliance_records;
reset role;
\echo == anon
set role anon; select count(*) from members;

\set ON_ERROR_STOP off
reset role;
\echo == duplicate award should FAIL, then reverse + re-award OK
insert into ledger_entries (member_id,type,points,actor_name,before_balance,after_balance,award_key) values ('11111111-1111-1111-1111-111111111111','earned',10,'t',0,0,'k1');
insert into ledger_entries (member_id,type,points,actor_name,before_balance,after_balance,award_key) values ('11111111-1111-1111-1111-111111111111','earned',10,'t',0,0,'k1');
insert into ledger_entries (member_id,type,points,actor_name,before_balance,after_balance,ref_entry_id) select member_id,'reversal',-10,'t',0,0,id from ledger_entries where award_key='k1';
insert into ledger_entries (member_id,type,points,actor_name,before_balance,after_balance,award_key) values ('11111111-1111-1111-1111-111111111111','earned',10,'t',0,0,'k1');
