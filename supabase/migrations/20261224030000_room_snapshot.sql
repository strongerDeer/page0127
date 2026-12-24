-- 내 방 사진(HJ 12/24): 서재 맨 위 카드가 대표 그림 대신 주인의 실제 방을 보여 준다.
-- 사진은 비공개 책을 가린 방문자용 장면이라 공개 읽기로 둔다(비로그인 방문자도 서재 카드를 본다).
-- 쓰기는 서버 액션이 로그인·체험 계정을 확인한 뒤 service_role 로만 한다 → anon·authenticated 쓰기 정책은 만들지 않는다.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('room-snapshots', 'room-snapshots', true, 2000000, array['image/webp', 'image/jpeg'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- 방이 바뀌었는지 보는 열쇠와 저장 시각(주소 ?v= 캐시 깨기).
-- room_appearance 는 표 단위 GRANT(authenticated SELECT·service_role 쓰기)라 열 GRANT 가 따로 필요 없다.
alter table public.room_appearance
  add column if not exists snapshot_key text check (snapshot_key is null or char_length(snapshot_key) <= 40),
  add column if not exists snapshot_at timestamptz;
