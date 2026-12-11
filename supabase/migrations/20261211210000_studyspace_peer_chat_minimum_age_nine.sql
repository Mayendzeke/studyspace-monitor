-- Enforce Study Space's minimum learner age across every peer-chat path.
-- This helper is shared by friend requests, direct messages, group invitations,
-- group membership, group message reads/sends, discovery and notifications.
begin;

create or replace function private.studyspace_peer_chat_eligible(p_learner uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.profiles p
    where p.id = p_learner
      and p.role = 'learner'
      and p.account_status = 'active'
      and p.date_of_birth is not null
      and extract(
        year from pg_catalog.age(
          pg_catalog.timezone('Africa/Mbabane', pg_catalog.now())::date,
          p.date_of_birth
        )
      ) >= 9
      and (
        extract(
          year from pg_catalog.age(
            pg_catalog.timezone('Africa/Mbabane', pg_catalog.now())::date,
            p.date_of_birth
          )
        ) >= 18
        or exists (
          select 1
          from public.guardian_verifications gv
          where gv.learner_id = p.id
            and gv.approval_status = 'approved'
            and gv.consent_given = true
            and gv.verified_at is not null
        )
      )
  );
$function$;

commit;
