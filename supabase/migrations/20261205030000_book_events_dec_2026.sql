-- 책 달력 12월에 보일 실제 행사·전시(2026-12-05 HJ "아무것도 없어서" 요청).
-- 날짜는 기사·기관 공지로 확인한 것만 넣는다. 어드민(/admin/book-calendar)에서 고치거나 지울 수 있다.
-- 고정 id + ON CONFLICT DO NOTHING — 여러 번 돌려도 같고, 어드민에서 고친 값을 덮어쓰지 않는다.
INSERT INTO public.book_events (id, kind, title, summary, place, link_url, starts_on, ends_on, repeats_yearly)
VALUES
  ('b0c4e000-0000-4000-8000-000000000006', 'exhibition', '위대한 유산전: 기증으로 빚은 우리의 이야기',
   '2025년에 기증받은 고문헌 45종을 보여 줘요. 태조 이성계의 ''왕지''가 처음 공개됐어요.',
   '국립중앙도서관 본관 5층 고문헌실', 'https://www.nl.go.kr/NL/contents/N40800000000.do',
   '2026-04-28', '2027-03-21', false),
  ('b0c4e000-0000-4000-8000-000000000007', 'event', '북마트 2026',
   '전국 책방이 고른 책을 주제별로 만나는 책 팝업이에요.',
   '서울 마포구 모두의 발전소', 'https://www.readersnews.com/news/articleView.html?idxno=200881',
   '2026-12-19', '2026-12-20', false)
ON CONFLICT (id) DO NOTHING;
