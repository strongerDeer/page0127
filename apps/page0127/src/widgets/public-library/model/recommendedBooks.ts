export type RecommendationEdition = {
  catalogId: string;
  yes24ItemId?: string | null;
  label?: string;
};

export type Recommendation = {
  title: string;
  editions?: readonly RecommendationEdition[];
  yes24?: { itemId: string; isbn: string; hasSpine: boolean };
  shareCover?: true;
};

const book = (
  title: string,
  catalogId: string,
  yes24ItemId: string,
  share?: Pick<Recommendation, 'shareCover'>
): Recommendation => ({
  title,
  editions: [{ catalogId, yes24ItemId }],
  ...share,
});

const yes24Book = (
  title: string,
  itemId: string,
  isbn: string,
  hasSpine = true
): Recommendation => ({ title, yes24: { itemId, isbn, hasSpine } });

// 최초 공개 추천의 순서를 고정한다. 이후 추가와 수정은 공식 서재에서 관리한다.
// 공개 카탈로그가 없으면 확인된 YES24 판본의 상세와 이미지를 사용한다.
// shareCover는 소설·인문·에세이·자연과학에서 YES24 회원리뷰 수를 기준으로 고른 네 권이다.
export const recommendedBooks: readonly Recommendation[] = [
  book('안녕이라 그랬어', '38a555b5-dd1d-4fe6-bcab-5c4b6515b3f5', '147560984'),
  book('여름은 고작 계절', '240cd436-a9b2-41c5-ad8e-904a1b0f1d80', '148025118'),
  book('기억상회', '19332b5d-3102-4590-9fb9-35996c08784f', '194492253'),
  book('희망', '553ea3fb-6976-461b-9021-f6859544d1ec', '90977017'),
  book('순례 주택', '69b197b5-f9a8-472d-8186-56cc76e9e873', '97963475'),
  book('긴긴밤', '3997e4ce-1f95-45d0-8819-f3d57edfeb72', '97255028'),
  book(
    '나의 아름다운 정원',
    '9a108ab0-77e7-4916-b2fb-9e890c4ce58e',
    '130710319'
  ),
  book(
    '아버지의 해방일지',
    '12fd20fe-eb99-434b-adc1-9670c3c9df5d',
    '112253263'
  ),
  book('불편한 편의점', '96a0b7f6-1ac5-4359-a234-6a9fc33f885f', '99308021', {
    shareCover: true,
  }),
  book('할머니의 야구공', '7a3c6905-19ba-4e66-8abb-f5f9f66db436', '126051641'),
  {
    title: '곰탕 1·2',
    editions: [
      {
        catalogId: '3c3e59b9-1bc1-4d08-a580-3dc4ba7cee18',
        yes24ItemId: '153918841',
        label: '1권',
      },
      {
        catalogId: 'c44b53f7-4a94-4998-b70e-6a89e5ac0329',
        yes24ItemId: '153918931',
        label: '2권',
      },
    ],
  },
  book('다나', 'cc2080bc-c41d-4094-a93d-977fc5653888', '176913261'),
  book(
    '빵충 사육 준수 사항',
    'dec37d9d-7289-4abd-a309-d4a171524d3e',
    '193459475'
  ),
  book('가녀장의 시대', 'c3e15b98-b86a-4c77-9a25-fe157e5551f1', '114273352'),
  book('피를 마시는 새 1', 'e9c658d7-1389-4ae1-91d8-bd5a7d54a50f', '1517229'),
  book(
    '명랑한 이시봉의 짧고 투쟁 없는 삶',
    'c479ae50-9402-43c4-be30-1d5f0dc0ff3d',
    '149193308'
  ),
  book(
    '존재의 세 가지 거짓말',
    '1c2db35b-d74d-4433-ab29-360efd9b6e75',
    '113450433'
  ),
  book('고슴도치의 우아함', '89c7d193-d0c0-47b8-b7a4-6bba0308a60f', '23059727'),
  book(
    '나미야 잡화점의 기적',
    '156fc260-f390-4dd7-a665-50a09f1869d0',
    '116586056'
  ),
  book(
    '가무사리 숲의 느긋한 나날',
    '70dc3195-1a2a-4938-ba42-7e7a45835fd4',
    '126866423'
  ),
  book(
    '가재가 노래하는 곳',
    'f57b6c0c-def4-4f5d-a52a-ccd5fe665365',
    '91433927'
  ),
  book(
    '건지 감자껍질파이 북클럽',
    'a7ad9740-06b4-49e3-89ea-0b7337f8423b',
    '147561512'
  ),
  book('그리스인 조르바', 'd3d84d59-6b4f-4b1b-af2b-84f25e54cf8b', '3647046'),
  book('대지', '2cc086fa-8c43-4968-8df5-97bbdc77e261', '362135'),
  book('사랑의 역사', 'e647566b-1098-401b-9a84-329ece16a735', '90399810'),
  book('삶의 한가운데', 'f9aa5e89-f9f4-4ba8-89e0-4601afa490ba', '63681'),
  book('소금 조각', '5849f225-fe02-468d-8f00-207c9c16ca25', '133847886'),
  book('인간 실격', '167d4975-f01f-4107-8e52-e6cb81a2e862', '1387488'),
  book('이방인', 'd04ead09-fb90-4a74-9ffe-c3441e5df1c5', '4827613'),
  book(
    '이처럼 사소한 것들',
    '93e3b30f-274e-4081-81ac-f752476cebb5',
    '123400303'
  ),
  book('제노사이드', 'e79d6280-1e79-47fd-b49d-d084a6a0f61f', '7218436'),
  book(
    '프로젝트 헤일메리',
    'c1d6cc01-8028-4439-a6db-16fee1e61076',
    '101375755'
  ),
  book('1cm 다이빙', '23216f14-e0f0-498a-9094-34597673e3ed', '86543588'),
  book(
    '나 같은 사람 또 있을까',
    'd798382f-eaf2-4d11-9fd8-8b555c66d5f8',
    '84888924'
  ),
  book('당신이 옳다', '9e091728-8721-4a10-a378-538bce8b82a1', '64694842'),
  book(
    '말하지 않고 말하기',
    '8dd9f7d3-0454-4b36-8e7a-8a9163662dfd',
    '188859332'
  ),
  book('명랑한 유언', '1090a246-78e2-407a-b240-5e61d6de79b2', '142761581'),
  book('미움받을 용기', 'b0897372-9aff-4014-ab0e-bfbfbb701298', '15058512', {
    shareCover: true,
  }),
  book(
    '삶을 대하는 태도에 관하여',
    '06014501-5b40-4e28-a8e0-d1d597965455',
    '150388160'
  ),
  book('손자병법', 'a1e229ad-0a3f-4168-acf9-1489d2f5e54e', '141737825'),
  book(
    '숨결이 바람 될 때',
    'b9fd25ef-8f45-4dcb-b48d-a28cd0adef8a',
    '30555650',
    { shareCover: true }
  ),
  book('압록강은 흐른다', '824761f9-17f2-40ee-a94c-d88a1bab2efd', '191889578'),
  book(
    '이토록 굉장한 세계',
    'bef101df-4aab-46dc-89b4-6f6ca290c357',
    '118164947',
    { shareCover: true }
  ),
  book(
    '잘했고 잘하고 있고 잘 될 것이다',
    '1796ae19-dd49-4dbf-9bc6-572479645485',
    '101682634'
  ),
  book(
    '하마터면 열심히 살 뻔했다',
    'e671490a-7af9-4073-affa-e65c933eb454',
    '126673723'
  ),
  book('홈in홈', 'b3748ec4-edea-478a-a0b0-4e83c56f105c', '114944733'),
  yes24Book('소금혁명! 환자의 반란', '125793049', '9791193607251'),
  yes24Book('지구에서 한아뿐', '76106687', '9791188862290'),
  yes24Book('인생', '122280138', '9791156754312'),
  yes24Book('위로의 책', '112198223', '9791162542965', false),
  yes24Book('밝은 밤', '102687133', '9788954681179'),
  book('모순', 'abb5c267-df22-4570-abe3-7f8f85a82928', '8759796'),
  yes24Book('마음 · 나쓰메 소세키', '29172898', '9788932317960'),
  yes24Book('쥬디 할머니', '172735124', '9791141615055'),
  yes24Book('독성 인간', '194300887', '9788901300283'),
  yes24Book('오베라는 남자', '17932082', '9791130605210'),
  book('데미안', 'a755081c-430a-4af6-8a23-d035dbe3de47', '176787'),
];
