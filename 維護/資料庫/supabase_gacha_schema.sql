create table if not exists public.gacha_species (
  species_key text primary key,
  chinese_name text not null default '',
  scientific_name text not null,
  category text not null,
  short_intro_zh text not null default '',
  iucn_code text not null default '',
  iucn_zh text not null default '',
  map_records bigint not null default 0,
  source_occurrence_records bigint not null default 0,
  grid_cell_count integer not null default 0,
  first_year integer,
  last_year integer,
  unknown_year_records bigint not null default 0,
  associated_districts_estimated text not null default '',
  district_record_counts_json jsonb not null default '{}'::jsonb,
  distribution_grid_records_json jsonb not null default '[]'::jsonb,
  photo_url text not null default '',
  photo_source_url text not null default '',
  photo_credit text not null default '',
  photo_license text not null default '',
  inat_taxon_url text not null default '',
  map_link_key text not null,
  region_assignment_method text not null default ''
);

create index if not exists gacha_species_category_idx
  on public.gacha_species (category);

create index if not exists gacha_species_map_records_idx
  on public.gacha_species (map_records desc);

alter table public.gacha_species enable row level security;

drop policy if exists "Allow public read access to gacha species"
  on public.gacha_species;

create policy "Allow public read access to gacha species"
  on public.gacha_species
  for select
  to anon, authenticated
  using (true);

grant select on public.gacha_species to anon, authenticated;
grant all on public.gacha_species to service_role;
