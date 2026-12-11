\set ON_ERROR_STOP on
-- Column-level privilege boundary: only response fields remain writable.
do $$
begin
  if has_column_privilege('authenticated','public.student_connections','requester_id','UPDATE')
     or has_column_privilege('authenticated','public.student_connections','addressee_id','UPDATE')
     or has_column_privilege('authenticated','public.student_connections','pair_high','UPDATE')
     or has_column_privilege('authenticated','public.student_connections','pair_low','UPDATE')
     or has_column_privilege('authenticated','public.student_connections','id','UPDATE')
     or has_column_privilege('authenticated','public.student_connections','created_at','UPDATE') then
    raise exception 'Protected student_connections identity/pair columns remain writable';
  end if;
  if not has_column_privilege('authenticated','public.student_connections','status','UPDATE')
     or not has_column_privilege('authenticated','public.student_connections','updated_at','UPDATE') then
    raise exception 'Response fields are not writable';
  end if;
end $$;

-- Legitimate recipient accepts the first pending request.
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',false);
update public.student_connections set status='accepted', updated_at=now()
where id='10000000-0000-4000-8000-000000000001';
reset role;

do $$
begin
  if (select status from public.student_connections where id='10000000-0000-4000-8000-000000000001') <> 'accepted' then
    raise exception 'Legitimate recipient acceptance failed';
  end if;
end $$;

-- A requester cannot accept their own outgoing request; RLS must leave it pending.
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',false);
update public.student_connections set status='accepted'
where id='10000000-0000-4000-8000-000000000002';
reset role;
do $$
begin
  if (select status from public.student_connections where id='10000000-0000-4000-8000-000000000002') <> 'pending' then
    raise exception 'Non-recipient changed a connection response';
  end if;
end $$;

-- The legitimate recipient can reject a pending request, including when the requester
-- is not eligible for chat; rejection must remain available to close unwanted requests.
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',false);
update public.student_connections set status='rejected', updated_at=now()
where id='10000000-0000-4000-8000-000000000002';
reset role;
do $$
begin
  if (select status from public.student_connections where id='10000000-0000-4000-8000-000000000002') <> 'rejected' then
    raise exception 'Legitimate recipient rejection failed';
  end if;
end $$;

-- Negative tests: changing participant IDs or pair keys is rejected by PostgreSQL privileges.
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',false);
do $$
begin
  begin
    update public.student_connections set requester_id='00000000-0000-4000-8000-000000000004'
    where id='10000000-0000-4000-8000-000000000001';
    raise exception 'requester_id mutation unexpectedly succeeded';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.student_connections set pair_high='00000000-0000-4000-8000-000000000001'
    where id='10000000-0000-4000-8000-000000000001';
    raise exception 'pair_high mutation unexpectedly succeeded';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.student_connections set pair_low='00000000-0000-4000-8000-000000000004'
    where id='10000000-0000-4000-8000-000000000001';
    raise exception 'pair_low mutation unexpectedly succeeded';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- Adult can enable visibility; minor without separate consent cannot; withdrawal always works.
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
select public.set_studyspace_leaderboard_visibility(true);
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',false);
do $$
begin
  begin
    perform public.set_studyspace_leaderboard_visibility(true);
    raise exception 'Unconsented minor unexpectedly enabled leaderboard visibility';
  exception when raise_exception then
    if sqlerrm = 'Unconsented minor unexpectedly enabled leaderboard visibility' then raise; end if;
  end;
end $$;
select public.set_studyspace_leaderboard_visibility(false);
-- A minor with separately recorded guardian leaderboard consent can enable visibility.
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000005',false);
select public.set_studyspace_leaderboard_visibility(true);
reset role;
do $$
begin
  if not exists (select 1 from public.student_leaderboard_preferences
                 where learner_id='00000000-0000-4000-8000-000000000005' and is_visible) then
    raise exception 'Guardian-consented minor could not enable leaderboard visibility';
  end if;
end $$;

-- Friend details reveal only visible and eligible profiles; hidden and under-age rows are absent.
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
do $$
declare n integer;
begin
  select count(*) into n from public.get_studyspace_friend_public_details(array[
    '00000000-0000-4000-8000-000000000004'::uuid,
    '00000000-0000-4000-8000-000000000002'::uuid,
    '00000000-0000-4000-8000-000000000003'::uuid
  ]);
  if n <> 1 then raise exception 'Friend details should return exactly one opted-in eligible adult; got %', n; end if;
end $$;

-- Peer search returns eligible 9+ targets, excludes under-9 and excludes under-9 caller.
do $$
declare n integer;
begin
  select count(*) into n from public.search_studyspace_learners('Adult');
  if n <> 1 then raise exception 'Expected one other eligible adult search result, got %', n; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',false);
do $$
declare n integer;
begin
  select count(*) into n from public.search_studyspace_learners('Adult');
  if n <> 0 then raise exception 'Under-9 caller unexpectedly received peer search results'; end if;
end $$;
reset role;



-- PostgreSQL generated columns enforce canonical pair keys independently of client input.
do $$
begin
 if not exists (select 1 from information_schema.columns where table_schema='public' and table_name='student_connections' and column_name='pair_low' and is_generated='ALWAYS' and lower(regexp_replace(generation_expression, '\\s+', '', 'g'))='least(requester_id,addressee_id)') then
  raise exception 'pair_low is not the expected generated column';
 end if;
 if not exists (select 1 from information_schema.columns where table_schema='public' and table_name='student_connections' and column_name='pair_high' and is_generated='ALWAYS' and lower(regexp_replace(generation_expression, '\\s+', '', 'g'))='greatest(requester_id,addressee_id)') then
  raise exception 'pair_high is not the expected generated column';
 end if;
end $$;

-- Central peer eligibility enforces age 9+ even when a guardian record exists.
do $$
begin
  if not private.studyspace_peer_chat_eligible('00000000-0000-4000-8000-000000000001') then
    raise exception 'Adult learner should be peer eligible';
  end if;
  if not private.studyspace_peer_chat_eligible('00000000-0000-4000-8000-000000000002') then
    raise exception 'Guardian-approved 9+ minor should be peer eligible';
  end if;
  if private.studyspace_peer_chat_eligible('00000000-0000-4000-8000-000000000003') then
    raise exception 'Under-9 learner with guardian approval must remain ineligible';
  end if;
  if not private.studyspace_peer_chat_eligible('00000000-0000-4000-8000-000000000006') then
    raise exception 'Learner exactly age 9 with guardian approval should be eligible';
  end if;
  if private.studyspace_peer_chat_eligible('00000000-0000-4000-8000-000000000007') then
    raise exception 'Learner with missing date of birth must remain ineligible';
  end if;
  if private.studyspace_peer_chat_eligible('00000000-0000-4000-8000-000000000008') then
    raise exception 'Minor without verified guardian approval must remain ineligible';
  end if;
end $$;;

-- Friend requests cannot bypass the age gate by using a known UUID.
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
do $$
begin
  begin
    insert into public.student_connections(id,requester_id,addressee_id,status)
    values ('10000000-0000-4000-8000-000000000003',
      '00000000-0000-4000-8000-000000000001',
      '00000000-0000-4000-8000-000000000003',
      '00000000-0000-4000-8000-000000000003',
      '00000000-0000-4000-8000-000000000001','pending');
    raise exception 'Adult unexpectedly sent a request to an under-9 learner';
  exception when insufficient_privilege then null;
  end;
  insert into public.student_connections(id,requester_id,addressee_id,status)
  values ('10000000-0000-4000-8000-000000000004',
    '00000000-0000-4000-8000-000000000001',
    '00000000-0000-4000-8000-000000000006','pending');
  begin
    insert into public.student_connections(id,requester_id,addressee_id,pair_high,pair_low,status)
    values ('10000000-0000-4000-8000-000000000005',
      '00000000-0000-4000-8000-000000000001',
      '00000000-0000-4000-8000-000000000008',
      '00000000-0000-4000-8000-000000000008',
      '00000000-0000-4000-8000-000000000001','pending');
    raise exception 'Adult unexpectedly sent a request to an unconsented minor';
  exception when insufficient_privilege then null;
  end;
end $$;;
reset role;

-- An under-9 requester cannot send a request even when the target is eligible.
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',false);
do $$
begin
  begin
    insert into public.student_connections(id,requester_id,addressee_id,pair_high,pair_low,status)
    values ('10000000-0000-4000-8000-000000000006',
      '00000000-0000-4000-8000-000000000003',
      '00000000-0000-4000-8000-000000000001',
      '00000000-0000-4000-8000-000000000001',
      '00000000-0000-4000-8000-000000000003','pending');
    raise exception 'Under-9 learner unexpectedly sent a friend request';
  exception when insufficient_privilege then null;
  end;
end $$;;
reset role;

do $$
begin
  if not exists (
    select 1 from public.student_connections
    where id='10000000-0000-4000-8000-000000000004'
      and status='pending'
      and pair_low='00000000-0000-4000-8000-000000000001'
      and pair_high='00000000-0000-4000-8000-000000000006'
  ) then
    raise exception 'Exactly-9 request without client pair keys was not stored canonically';
  end if;
  if exists (select 1 from public.student_connections where id in (
    '10000000-0000-4000-8000-000000000003',
    '10000000-0000-4000-8000-000000000005',
    '10000000-0000-4000-8000-000000000006'
  )) then
    raise exception 'A prohibited age/consent friend request was stored';
  end if;
end $$;;


-- Message attachment storage must follow the same participant and peer-eligibility gates.
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',false);
do $$
declare n integer;
begin
  select count(*) into n from storage.objects where name='adult1/dm-eligible.pdf';
  if n <> 1 then raise exception 'Eligible direct-message recipient could not read attachment'; end if;
end $$;;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',false);
do $$
declare n integer;
begin
  select count(*) into n from storage.objects where name='adult1/dm-under9.pdf';
  if n <> 0 then raise exception 'Under-9 learner could read a direct-message attachment'; end if;
  select count(*) into n from storage.objects where name='groups/group1/child.pdf';
  if n <> 0 then raise exception 'Under-9 learner could read a group-chat attachment'; end if;
end $$;;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
do $$
declare n integer;
begin
  select count(*) into n from storage.objects where name='groups/group1/adult1.pdf';
  if n <> 1 then raise exception 'Eligible group member could not read group attachment'; end if;
  select count(*) into n from storage.objects where name='00000000-0000-4000-8000-000000000001/orphaned-own-upload.pdf';
  if n <> 1 then raise exception 'Active learner cannot read their own uploaded attachment'; end if;
end $$;;
reset role;

-- Notifications are server-authored; authenticated users may update read_at only.
do $$
begin
  if has_table_privilege('authenticated','public.studyspace_notifications','UPDATE')
     or has_table_privilege('authenticated','public.studyspace_notifications','INSERT')
     or has_table_privilege('authenticated','public.studyspace_notifications','DELETE') then
    raise exception 'Authenticated retains notification INSERT, UPDATE or DELETE table privileges';
  end if;
  if has_column_privilege('authenticated','public.studyspace_notifications','title','INSERT')
     or has_column_privilege('authenticated','public.studyspace_notifications','user_id','INSERT')
     or has_column_privilege('authenticated','public.studyspace_notifications','read_at','INSERT') then
    raise exception 'Authenticated retains column-level notification INSERT privileges';
  end if;
  if not has_column_privilege('authenticated','public.studyspace_notifications','read_at','UPDATE') then
    raise exception 'Authenticated cannot mark their own notification as read';
  end if;
  if has_column_privilege('authenticated','public.studyspace_notifications','title','UPDATE')
     or has_column_privilege('authenticated','public.studyspace_notifications','body','UPDATE')
     or has_column_privilege('authenticated','public.studyspace_notifications','user_id','UPDATE')
     or has_column_privilege('authenticated','public.studyspace_notifications','event_key','UPDATE')
     or has_column_privilege('authenticated','public.studyspace_notifications','category','UPDATE')
     or has_column_privilege('authenticated','public.studyspace_notifications','action_page','UPDATE')
     or has_column_privilege('authenticated','public.studyspace_notifications','entity_id','UPDATE')
     or has_column_privilege('authenticated','public.studyspace_notifications','created_at','UPDATE')
     or has_column_privilege('authenticated','public.studyspace_notifications','id','UPDATE') then
    raise exception 'Authenticated can still rewrite protected notification fields';
  end if;
end $$;;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
do $$
declare affected integer;
begin
  update public.studyspace_notifications set read_at=now()
  where id='50000000-0000-4000-8000-000000000001';
  get diagnostics affected = row_count;
  if affected <> 1 then
    raise exception 'Expected to update exactly one own notification read timestamp; updated %', affected;
  end if;
end $$;;
do $$
begin
  begin
    update public.studyspace_notifications set title='Forged notification'
    where id='50000000-0000-4000-8000-000000000001';
    raise exception 'Notification title unexpectedly remained writable';
  exception when insufficient_privilege then null;
  end;
end $$;;
reset role;
do $$
declare v_title text; v_read_at timestamptz;
begin
  select title, read_at into v_title, v_read_at
  from public.studyspace_notifications
  where id='50000000-0000-4000-8000-000000000001';
  if v_title is distinct from 'A real notification' then
    raise exception 'Notification title changed unexpectedly: %', v_title;
  end if;
  if v_read_at is null then
    raise exception 'Notification read_at remained null after permitted update';
  end if;
end $$;;


-- Ineligible group members must not appear in peer rosters or another sender's receipts.
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
do $$
declare n integer;
begin
  select count(*) into n from public.get_studyspace_group_members('40000000-0000-4000-8000-000000000001');
  if n <> 2 then raise exception 'Eligible group roster should exclude the under-9 member; got %', n; end if;
  select count(*) into n from public.studyspace_group_members
    where group_id='40000000-0000-4000-8000-000000000001';
  if n <> 2 then raise exception 'Group membership RLS exposed an ineligible learner'; end if;
  select count(*) into n from public.studyspace_group_message_receipts
    where message_id='30000000-0000-4000-8000-000000000001';
  if n <> 1 then raise exception 'Sender receipt view exposed an ineligible learner receipt'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',false);
do $$
declare n integer;
begin
  begin
    perform * from public.get_studyspace_group_members('40000000-0000-4000-8000-000000000001');
    raise exception 'Under-9 learner unexpectedly retrieved a group roster';
  exception when raise_exception then
    if sqlerrm = 'Under-9 learner unexpectedly retrieved a group roster' then raise; end if;
  end;
  select count(*) into n from public.studyspace_group_members
    where group_id='40000000-0000-4000-8000-000000000001';
  if n <> 1 then raise exception 'Under-9 learner can see other group members'; end if;
  select count(*) into n from public.studyspace_user_presence;
  if n <> 1 then raise exception 'Under-9 learner can see other learners presence'; end if;
  select count(*) into n from public.get_studyspace_friend_public_details(array['00000000-0000-4000-8000-000000000004'::uuid]);
  if n <> 0 then raise exception 'Under-9 learner can enumerate opted-in peer profile details'; end if;
  select count(*) into n from public.studyspace_group_message_receipts
    where learner_id <> (select auth.uid());
  if n <> 0 then raise exception 'Under-9 learner can see other learners message receipts'; end if;
  begin
    insert into public.studyspace_group_message_receipts(message_id,learner_id)
    values ('30000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000003');
    raise exception 'Under-9 learner unexpectedly wrote a group receipt';
  exception when insufficient_privilege then null;
  end;
  update public.studyspace_group_message_receipts set read_at=now()
    where message_id='30000000-0000-4000-8000-000000000001'
      and learner_id='00000000-0000-4000-8000-000000000003';
end $$;
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
do $$
declare n integer;
begin
  select count(*) into n from public.studyspace_user_presence;
  if n <> 2 then raise exception 'Eligible group member should see self and eligible peers presence, got %', n; end if;
  select count(*) into n from public.get_studyspace_friend_public_details(array['00000000-0000-4000-8000-000000000004'::uuid]);
  if n <> 1 then raise exception 'Eligible learner should read opted-in peer profile details'; end if;
end $$;
reset role;
do $$
begin
  if (select read_at from public.studyspace_group_message_receipts
      where message_id='30000000-0000-4000-8000-000000000001'
        and learner_id='00000000-0000-4000-8000-000000000003') is not null then
    raise exception 'Under-9 learner updated a group message receipt';
  end if;
end $$;

select 'peer privacy PostgreSQL integration assertions passed' as result;
