alter table public.global_books
  add column series_name text,
  add column series_publisher text,
  add column series_volume integer,
  add column series_provider_id bigint,
  add column series_checked_at timestamptz,
  add constraint global_books_series_details check (
    (series_name is null and series_publisher is null and series_volume is null and series_provider_id is null)
    or (
      series_name is not null and length(btrim(series_name)) between 1 and 200
      and series_publisher is not null and length(btrim(series_publisher)) between 1 and 200
      and (series_volume is null or series_volume between 1 and 9999)
      and (series_provider_id is null or series_provider_id > 0)
    )
  );

-- Catalog series data is written by the server, including when a manual book is submitted.
create function public.guard_catalog_series_columns()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if auth.role() in ('anon', 'authenticated') and (
    row(new.series_name, new.series_publisher, new.series_volume, new.series_provider_id, new.series_checked_at)
      is distinct from
    row(old.series_name, old.series_publisher, old.series_volume, old.series_provider_id, old.series_checked_at)
  ) then
    raise exception 'catalog series fields can only be written by the server' using errcode = '42501';
  end if;
  return new;
end
$$;

create trigger guard_catalog_series_columns
before update of series_name, series_publisher, series_volume, series_provider_id, series_checked_at
on public.global_books
for each row execute function public.guard_catalog_series_columns();

-- The unique ISBN keeps the embedded relationship to at most one catalog row.
create function public.reading_catalog_series(reading public.books)
returns setof public.global_books
language sql stable rows 1 security invoker
as $$
  select catalog.* from public.global_books catalog
  where catalog.isbn = reading.isbn and catalog.series_name is not null
$$;

revoke execute on function public.reading_catalog_series(public.books) from public;
grant execute on function public.reading_catalog_series(public.books)
  to anon, authenticated, service_role;
