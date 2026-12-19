create table if not exists public.citizen_submissions (
  id uuid primary key default gen_random_uuid(),
  submitter_id uuid references auth.users(id) on delete set null,
  photo_path text not null,
  observed_at timestamptz not null,
  district text not null check (district in (
    '中西區', '東區', '南區', '灣仔區', '九龍城區', '觀塘區', '深水埗區',
    '黃大仙區', '油尖旺區', '離島區', '葵青區', '北區', '西貢區', '沙田區',
    '大埔區', '荃灣區', '屯門區', '元朗區'
  )),
  species_key text references public.gacha_species(species_key) on delete set null,
  species_name_proposed text,
  species_uncertain boolean not null default true,
  notes text not null default '' check (char_length(notes) <= 800),
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  moderation_status text not null default 'pending'
    check (moderation_status in ('pending', 'approved', 'rejected')),
  moderation_notes text not null default '',
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  consent_publication boolean not null default false check (consent_publication),
  created_at timestamptz not null default now(),
  check (species_uncertain or species_key is not null),
  check ((latitude is null) = (longitude is null))
);

create index if not exists citizen_submissions_status_created_idx
  on public.citizen_submissions (moderation_status, created_at desc);

create index if not exists citizen_submissions_species_idx
  on public.citizen_submissions (species_key)
  where species_key is not null;

alter table public.citizen_submissions enable row level security;

drop policy if exists "Anyone can submit a pending wildlife observation"
  on public.citizen_submissions;

create policy "Anyone can submit a pending wildlife observation"
  on public.citizen_submissions
  for insert
  to anon, authenticated
  with check (
    moderation_status = 'pending'
    and consent_publication
    and photo_path <> ''
    and (submitter_id is null or submitter_id = auth.uid())
  );

grant insert on public.citizen_submissions to anon, authenticated;
grant all on public.citizen_submissions to service_role;

create or replace view public.citizen_public_observations as
select
  id,
  photo_path,
  observed_at,
  district,
  species_key,
  species_name_proposed,
  species_uncertain,
  notes,
  created_at
from public.citizen_submissions
where moderation_status = 'approved';

grant select on public.citizen_public_observations to anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'citizen-submissions',
  'citizen-submissions',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Anyone can upload a citizen observation photo"
  on storage.objects;

create policy "Anyone can upload a citizen observation photo"
  on storage.objects
  for insert
  to anon, authenticated
  with check (
    bucket_id = 'citizen-submissions'
    and name ~ '^[0-9a-fA-F-]{36}/[^/]+$'
  );
