import { Children, Fragment, isValidElement } from 'react';
import ReactMarkdown, {
  type Components,
  type ExtraProps,
} from 'react-markdown';

import { ChevronDown } from 'lucide-react';

import {
  isAllowedImageSrc,
  readImageSize,
  shouldResizeStoryImage,
} from '../model/bodyImage';
import {
  collectStoryVideoPosters,
  getLegacyStoryVideoPoster,
  parseStoryVideo,
  storyVideoUrl,
} from '../model/bodyVideo';
import { splitBracketTokens } from '../model/bracketTokens';
import { parseChartBlock } from '../model/chartBlock';
import { readImageGroup } from '../model/imageGroup';
import {
  parseLinkCardMarker,
  readBookCalendarImageCard,
} from '../model/linkCardMarker';
import { isMapMarkerText } from '../model/mapMarker';
import { remarkStoryTables } from '../model/remarkStoryTables';
import { splitSpoilers } from '../model/spoilerBlock';
import { BodyLinkCard } from './BodyLinkCard';
import {
  AgeTableChart,
  BarChart,
  BookRankingChart,
  ChartError,
  ColumnChart,
  ShelfCompareChart,
  SingleStatChart,
  SlopeChart,
} from './StoryChart';
import { StoryPreviewImage } from './StoryPreviewImage';

import type { MyRecordChart, RankingBook } from '../model/chartBlock';
import type { LinkCardData } from '../model/linkCardMarker';
import type { StoryImage as StoryImageData } from '../model/types';
import type { ReactNode } from 'react';

/** 문단 속 글자 조각에서 『』 붙은 어절을 nowrap 으로 감싼다(이유: model/bracketTokens) */
const keepBracketsTogether = (children: ReactNode): ReactNode => {
  const list = Array.isArray(children) ? children : [children];
  return list.map((child, i) => {
    if (typeof child !== 'string') return child;
    return splitBracketTokens(child).map((part, j) =>
      part.nowrap ? (
        <span key={`${i}-${j}`} className='whitespace-nowrap'>
          {part.text}
        </span>
      ) : (
        part.text
      )
    );
  });
};

const Paragraph = ({ children }: { children?: ReactNode }) => (
  <p className='mt-4 break-keep text-[17px] leading-[1.75] text-text-body first:mt-0'>
    {keepBracketsTogether(children)}
  </p>
);

const StoryTable: NonNullable<Components['table']> = ({ node, children }) => {
  const head = node?.children.find(
    (child) => child.type === 'element' && child.tagName === 'thead'
  );
  const row =
    head?.type === 'element'
      ? head.children.find(
          (child) => child.type === 'element' && child.tagName === 'tr'
        )
      : undefined;
  const columns =
    row?.type === 'element'
      ? row.children.filter(
          (child) => child.type === 'element' && child.tagName === 'th'
        )
      : [];
  const firstColumn = columns[0];
  const firstLabel =
    firstColumn?.type === 'element' ? firstColumn.children[0] : undefined;
  const monthly =
    columns.length === 3 &&
    firstLabel?.type === 'text' &&
    firstLabel.value.trim() === '월';
  const wide = columns.length > 3;

  return (
    <div
      className='mt-5 max-w-full overflow-x-auto rounded-xl border border-line focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary'
      {...(wide
        ? { role: 'region', 'aria-label': '가로로 볼 수 있는 표', tabIndex: 0 }
        : {})}
    >
      <table
        className={`w-full table-fixed border-collapse text-[15px] leading-relaxed text-text-body sm:text-base ${wide ? 'min-w-[40rem]' : ''}`}
      >
        {monthly && (
          <colgroup>
            <col className='w-12 sm:w-16' />
            <col className='w-[32%]' />
            <col />
          </colgroup>
        )}
        {children}
      </table>
    </div>
  );
};

/**
 * 독후감 본문(마크다운) → 서비스 스타일. 공개 페이지(서버)와 어드민 미리보기(브라우저)가 같이 쓴다.
 * 훅이 없어 서버·클라이언트 어디서든 그려진다 — 미리보기가 실제 화면과 똑같아야 해서 한 곳에 둔다.
 *
 * 독후감은 일반 게시글처럼 읽혀야 해서 본문 글자는 17px 로 크게 둔다.
 * 줄 간격 1.75·문단 사이 16px(HJ 2026-11-30: 1.9·20px 은 폰에서 너무 듬성듬성). 정렬은 왼쪽 —
 * 양쪽 정렬은 keep-all 과 같이 쓰면 좁은 폰 화면에서 단어 사이가 벌어져 HJ 가 왼쪽을 골랐다.
 * 한글은 단어 중간에서 끊기지 않게 break-keep.
 *
 * 보안: react-markdown 은 본문 속 HTML 태그를 그리지 않고 글자로 둔다(rehype-raw 를 안 쓴다).
 * 쓰는 사람이 운영자뿐이어도 <script> 가 공개 페이지에 섞일 길을 아예 두지 않는다.
 */
const components: Components = {
  // 본문 안 제목 단계(#, ##, ###)는 StoryMarkdown 이 headingLevel 에 맞춰 덮어쓴다(아래 headingComponents)
  p: ({ children }) => <Paragraph>{children}</Paragraph>,
  blockquote: ({ node, children }) => {
    const firstElement = node?.children.find(
      (child) => child.type === 'element'
    );
    const marker =
      firstElement?.type === 'element' &&
      firstElement.tagName === 'p' &&
      firstElement.children.length === 1 &&
      firstElement.children[0]?.type === 'text' &&
      firstElement.children[0].value.trim() === '[!BOX]';

    const content = Children.toArray(children);
    const markerIndex = marker ? content.findIndex(isValidElement) : -1;

    return (
      <blockquote
        className={
          marker
            ? 'mt-6 rounded-xl border border-line bg-muted px-4 py-5 text-text-subtle sm:px-6 [&>p]:mt-3 [&>p]:text-base [&>p:first-child]:mt-0'
            : 'mt-6 border-l-2 border-line pl-4 text-text-subtle [&>p]:mt-2 [&>p]:text-base'
        }
      >
        {markerIndex < 0
          ? children
          : content.filter((_, index) => index !== markerIndex)}
      </blockquote>
    );
  },
  ul: ({ children }) => (
    <ul className='mt-4 list-disc space-y-1 pl-5 text-base leading-relaxed text-text-body [&>li>p]:mt-0 [&>li>p]:text-inherit [&>li>p]:leading-[inherit] [&>li>ul]:mt-1 [&>li>ul]:list-[circle] [&>li>ul]:space-y-0.5 [&>li>ul]:pl-4 [&>li>ul]:text-[15px] [&>li>ul]:leading-relaxed'>
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className='mt-5 list-decimal space-y-1 pl-5 text-[17px] leading-[1.75] text-text-body'>
      {children}
    </ol>
  ),
  table: StoryTable,
  thead: ({ children }) => (
    <thead className='bg-muted text-text-strong'>{children}</thead>
  ),
  th: ({ children, style }) => (
    <th
      scope='col'
      style={style}
      className='px-2 py-2.5 text-left align-top font-semibold wrap-anywhere break-keep sm:px-4'
    >
      {children}
    </th>
  ),
  td: ({ children, style }) => (
    <td
      style={style}
      className='border-t border-line-soft px-2 py-2.5 align-top wrap-anywhere break-keep sm:px-4'
    >
      {children}
    </td>
  ),
  a: ({ href, children }) => {
    const external = Boolean(href && /^https?:\/\//.test(href));
    return (
      <a
        href={href}
        className='text-primary underline underline-offset-2'
        {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      >
        {children}
      </a>
    );
  },
  strong: ({ children }) => (
    <strong className='font-semibold text-text-strong'>{children}</strong>
  ),
  hr: () => <hr className='my-10 border-line' />,
};

/**
 * 본문 #·## 을 몇 단계 제목으로 그릴지.
 *
 * 왜 바꿀 수 있게 했나: 책 없는 글(숫자로 보는 독서)은 페이지에 h1 뒤 h2 가 하나도 없었다 —
 * 검색엔진이 글의 큰 갈래를 읽을 단서가 h2 다. 책 글은 페이지가 "독후감" h2 를 먼저 달아 두므로
 * 본문 소제목은 그 아래(h3)여야 단계가 맞는다. 그래서 페이지가 고른다. 겉모양은 둘 다 같다.
 */
const headingComponents = (
  level: 2 | 3,
  lineOffsets?: number[],
  onHeadingNavigate?: (offset: number) => void
): Components => {
  const Top = level === 2 ? 'h2' : 'h3';
  const Sub = level === 2 ? 'h3' : 'h4';
  const heading = (Tag: typeof Top | typeof Sub, className: string) => {
    const MarkdownHeading = ({
      node,
      children,
    }: ExtraProps & { children?: ReactNode }) => {
      const line = node?.position?.start.line;
      const offset = line === undefined ? undefined : lineOffsets?.[line - 1];
      return (
        <Tag className={className} data-source-offset={offset}>
          {children}
          {offset !== undefined && onHeadingNavigate && (
            <button
              type='button'
              onClick={() => onHeadingNavigate(offset)}
              className='ml-2 align-middle text-xs font-normal text-text-subtle underline underline-offset-2'
            >
              원문
            </button>
          )}
        </Tag>
      );
    };
    return MarkdownHeading;
  };
  return {
    h1: heading(Top, 'heading-2 mt-10 first:mt-0'),
    h2: heading(Top, 'heading-2 mt-10 first:mt-0'),
    h3: heading(Sub, 'mt-8 text-lg font-semibold text-text-strong'),
  };
};

/**
 * 본문 그림(HJ 2026-11-27 A안) — 어드민 "그림 넣기"가 `![설명](버킷 주소#가로x세로 "캡션")` 을 넣는다.
 *
 * - 허용 주소(우리 버킷·public/images/stories)만 그린다. 다른 주소는 아무것도 그리지 않는다
 *   (어드민 미리보기에서는 왜 안 보이는지 알려 준다). 저장 검사도 같은 함수로 막는다.
 * - 마크다운 그림은 <p> 안에 들어간다. <figure>·<div> 는 <p> 안에 둘 수 없어(하이드레이션 경고)
 *   겉을 block 으로 바꾼 <span> 으로 감싼다.
 * - 주소 끝 #가로x세로 로 width/height 를 줘서, 그림이 뜨기 전에 자리를 잡는다(CLS 0).
 * - 큰 업로드 그림만 본문 폭에 맞춰 전송한다. 크기를 모르는 그림은 원본을 쓴다.
 */
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;

const StoryImage = ({
  src,
  alt,
  title,
  preview,
}: {
  src?: unknown;
  alt?: string;
  title?: string;
  preview: boolean;
}) => {
  const url = typeof src === 'string' ? src : '';
  if (!isAllowedImageSrc(url, SUPABASE_URL))
    return preview ? (
      <span className='mt-6 block rounded-lg border border-dashed border-destructive p-3 text-sm text-destructive'>
        이 그림은 공개 페이지에 나오지 않아요 — &quot;그림 넣기&quot;로 올린
        그림만 보여요.
      </span>
    ) : null;
  const size = readImageSize(url);
  return (
    <span className='mt-8 mb-2 block'>
      {size &&
      url.startsWith('https://') &&
      !preview &&
      shouldResizeStoryImage({ src: url, width: size.width }) ? (
        <StoryPreviewImage
          src={url.split('#')[0]}
          alt={alt ?? ''}
          {...size}
          loading='lazy'
          sizes='(min-width: 768px) 720px, calc(100vw - 40px)'
          className='mx-auto block h-auto max-w-full rounded-xl border border-line-soft'
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- 크기 미상 또는 기존 정적 그림
        <img
          src={url}
          alt={alt ?? ''}
          {...(size ?? {})}
          loading='lazy'
          decoding='async'
          className='mx-auto block h-auto max-w-full rounded-xl border border-line-soft'
        />
      )}
      {title && (
        <span className='mt-2 block text-center text-sm break-keep text-text-subtle'>
          {title}
        </span>
      )}
    </span>
  );
};

/** ```chart 코드 블록이면 그 안의 글자, 아니면 null */
const chartSource = (node: ExtraProps['node']): string | null => {
  const code = node?.children[0];
  if (code?.type !== 'element' || code.tagName !== 'code') return null;
  const className = code.properties.className;
  const classes = Array.isArray(className) ? className : [];
  if (!classes.includes('language-chart')) return null;
  return code.children
    .map((child) => (child.type === 'text' ? child.value : ''))
    .join('');
};

type StoryMarkdownProps = {
  body: string;
  afterParagraph?: { endsWith: string; content: ReactNode };
  /** 어드민 미리보기 — 틀린 차트 블록의 이유를 보여 준다(공개 페이지는 조용히 건너뛴다) */
  preview?: boolean;
  /**
   * 내 기록 블록(type: my-record)을 그릴 컴포넌트.
   *
   * 왜 밖에서 받나: 내 기록은 로그인을 확인하고 API 를 부르는 브라우저 컴포넌트라 features 층에 있다.
   * entities 가 features 를 import 하면 FSD 규칙(아래 층은 위 층을 모른다)이 깨지므로,
   * 페이지(app)가 끼워 넣는다 — "의존성 주입". 안 넘기면 그 블록은 그리지 않는다.
   */
  renderMyRecord?: (spec: MyRecordChart) => ReactNode;
  /**
   * 본문 #·## 의 제목 단계. 기본 3(h3) — 페이지에 이미 h2 가 있을 때(책 글의 "독후감").
   * 책 없는 글처럼 본문 소제목이 글의 큰 갈래면 2.
   */
  headingLevel?: 2 | 3;
  onHeadingNavigate?: (offset: number) => void;
  /**
   * 본문 속 `[[인물관계도]]` 한 줄 자리에 그릴 관계도 섹션(HJ 2026-11-30 A안, model/mapMarker).
   *
   * renderMyRecord 와 같은 이유로 밖에서 받는다 — 관계도(크게 보기)는 widgets 층의 클라이언트
   * 컴포넌트라 entities 가 직접 import 하지 않는다. 안 넘기면 표시 줄은 아무것도 그리지 않는다
   * (글자 "[[인물관계도]]"가 그대로 보이지 않게).
   */
  renderCharacterMap?: () => ReactNode;
  /**
   * 빈 줄 없이 연달아 적은 그림 묶음 자리에 그릴 카드 슬라이드(HJ 2026-12-07 A안, model/imageGroup).
   *
   * 같은 이유로 밖에서 받는다 — 슬라이드(embla·크게 보기)는 widgets 층 클라이언트 컴포넌트다.
   * 안 넘기면(어드민 미리보기) 그림을 한 장씩 세로로 그리고 "공개 페이지에서는 슬라이드"라고 알려 준다.
   */
  renderImageSlider?: (images: StoryImageData[]) => ReactNode;
  /**
   * `[[링크카드 /경로]]` 한 줄 자리에 그릴 카드 정보(HJ 2026-12-13 B안, model/linkCardMarker).
   *
   * 정보(제목·설명·썸네일)는 DB·정적 데이터라 서버 페이지가 미리 찾아 경로별로 넘긴다 —
   * 이 컴포넌트는 훅·요청 없이 그리기만 한다(어드민 미리보기에서도 그대로 쓰려고).
   * 정보가 없는 경로는 공개 페이지에서 아무것도 그리지 않고, 미리보기에서는 이유를 알려 준다.
   */
  linkCards?: Record<string, LinkCardData>;
  rankingBooks?: RankingBook[];
};

/**
 * 본문 마크다운 → 서비스 스타일 + 차트 블록.
 *
 * 차트는 ```chart 코드 블록으로 적는다(문법: model/chartBlock.ts). react-markdown 은 코드 블록을
 * pre > code.language-chart 로 넘겨 주므로, pre 를 갈아 끼워 그 자리에 차트를 그린다.
 * 다른 언어의 코드 블록은 평범한 코드로 둔다.
 */
export const StoryMarkdown = ({
  body,
  afterParagraph,
  preview = false,
  renderMyRecord,
  headingLevel = 3,
  renderCharacterMap,
  renderImageSlider,
  linkCards,
  rankingBooks,
  onHeadingNavigate,
}: StoryMarkdownProps) => {
  const videoPosters = collectStoryVideoPosters(body);
  const withCharts: Components = {
    ...components,
    // `[[인물관계도]]` 만 있는 문단 → 그 자리에 관계도. <p> 를 통째로 바꿔 끼우므로
    // 관계도의 <section>·<div> 가 <p> 안에 들어가지 않는다(하이드레이션 경고 X).
    p: ({ node, children }) => {
      const video =
        typeof children === 'string' ? parseStoryVideo(children) : null;
      if (video) {
        const poster =
          videoPosters.get(video.videoId) ??
          getLegacyStoryVideoPoster(video.storyId, video.videoId);
        const ratio = poster ? poster.width / poster.height : undefined;
        return (
          <video
            aria-label='본문 영상'
            className='mx-auto my-6 block h-auto max-h-[75svh] w-auto max-w-full rounded-xl bg-black object-contain'
            controls
            playsInline
            poster={poster?.src}
            width={poster?.width}
            height={poster?.height}
            style={
              ratio && poster
                ? {
                    aspectRatio: ratio,
                    width: `min(100%, ${ratio * 75}svh, ${poster.width}px)`,
                  }
                : undefined
            }
            preload={poster ? 'none' : 'metadata'}
            src={storyVideoUrl(video.storyId, video.videoId)}
          />
        );
      }
      if (typeof children === 'string' && isMapMarkerText(children))
        return renderCharacterMap ? (
          <div className='mt-10 first:mt-0'>{renderCharacterMap()}</div>
        ) : null;
      // `[[링크카드 /경로]]` 만 있는 문단 → 가로형 링크 카드. <p> 를 통째로 바꿔 <a> 블록이 <p> 안에 안 들어가게 한다
      const cardPath =
        typeof children === 'string' ? parseLinkCardMarker(children) : null;
      if (cardPath) {
        const card = linkCards?.[cardPath];
        if (card) return <BodyLinkCard card={card} />;
        return preview ? (
          <p className='mt-6 rounded-lg border border-dashed border-destructive p-3 text-sm text-destructive'>
            링크 카드를 못 찾았어요: {cardPath} — 공개된 글·필사 페이지 주소만
            카드가 돼요.
          </p>
        ) : null;
      }
      const calendarCard = readBookCalendarImageCard(node, SUPABASE_URL);
      if (calendarCard) return <BodyLinkCard card={calendarCard} />;
      // 그림만 2장 이상 붙어 있는 문단 → 카드 슬라이드. 관계도처럼 <p> 를 통째로 바꿔 끼운다
      const group = readImageGroup(node, SUPABASE_URL);
      if (group) {
        if (renderImageSlider)
          return (
            <div className='mt-8 mb-2 first:mt-0'>
              {renderImageSlider(group)}
            </div>
          );
        if (preview)
          return (
            <div className='mt-8 first:mt-0'>
              <p className='rounded-lg border border-dashed border-line p-3 text-sm text-text-subtle'>
                공개 페이지에서는 아래 그림 {group.length}장이 넘겨 보는
                슬라이드로 나와요.
              </p>
              <Paragraph>{children}</Paragraph>
            </div>
          );
      }
      const lastChild = node?.children.at(-1);
      if (
        afterParagraph &&
        lastChild?.type === 'text' &&
        lastChild.value.trimEnd().endsWith(afterParagraph.endsWith)
      ) {
        return (
          <>
            <Paragraph>{children}</Paragraph>
            {afterParagraph.content}
          </>
        );
      }
      return <Paragraph>{children}</Paragraph>;
    },
    img: ({ src, alt, title }) => (
      <StoryImage src={src} alt={alt} title={title} preview={preview} />
    ),
    pre: ({ node, children }) => {
      const source = chartSource(node);
      if (source === null)
        return (
          <pre className='mt-5 overflow-x-auto rounded-lg bg-muted p-4 text-sm'>
            {children}
          </pre>
        );

      const result = parseChartBlock(source);
      if (!result.ok)
        return preview ? <ChartError message={result.error} /> : null;

      const { spec } = result;
      switch (spec.type) {
        case 'number':
        case 'people':
          return <SingleStatChart spec={spec} />;
        case 'bar':
          return <BarChart spec={spec} />;
        case 'column':
          return <ColumnChart spec={spec} />;
        case 'slope':
          return <SlopeChart spec={spec} />;
        case 'shelf':
          return <ShelfCompareChart spec={spec} />;
        case 'age-table':
          return <AgeTableChart spec={spec} />;
        case 'ranking':
          return (
            <BookRankingChart
              spec={spec}
              catalog={rankingBooks}
              preview={preview}
            />
          );
        case 'my-record':
          return renderMyRecord ? (
            <div className='mt-8'>{renderMyRecord(spec)}</div>
          ) : null;
      }
    },
  };

  // 결말 접기(model/spoilerBlock): 표시 줄로 본문을 나눠 조각마다 따로 그리고, 결말 조각만 접어 둔다.
  // 표시가 없으면 조각이 하나라 예전과 똑같이 그려진다.
  return splitSpoilers(body, Boolean(onHeadingNavigate)).map((segment, i) => {
    const renderers = {
      ...withCharts,
      ...headingComponents(
        headingLevel,
        segment.lineOffsets,
        onHeadingNavigate
      ),
    };
    const content = (
      <ReactMarkdown components={renderers} remarkPlugins={[remarkStoryTables]}>
        {segment.body}
      </ReactMarkdown>
    );
    return (
      <Fragment key={i}>
        {segment.spoiler ? <SpoilerFold>{content}</SpoilerFold> : content}
      </Fragment>
    );
  });
};

/**
 * 결말 구간 상자 — 브라우저 기본 접기(<details>/<summary>).
 *
 * 왜 useState 버튼이 아니라 <details> 인가(HJ 2026-12-01 A안):
 * - 열고 닫기를 브라우저가 하므로 JS·하이드레이션 없이 서버 컴포넌트 그대로 동작한다.
 * - 키보드(Enter·Space)·스크린리더(펼침/접힘 상태)를 기본으로 지원한다.
 * - 접힌 글도 HTML 안에 있어 검색엔진이 읽는다(SEO 손해 없음).
 * 펼침/접힘 글자는 group-open 으로 CSS 만으로 바꾼다.
 */
const SpoilerFold = ({ children }: { children: ReactNode }) => (
  <details className='group mt-8 rounded-2xl border border-line bg-card first:mt-0'>
    <summary className='flex cursor-pointer list-none items-center gap-3 rounded-2xl px-5 py-4 outline-none focus-visible:ring-2 focus-visible:ring-primary [&::-webkit-details-marker]:hidden'>
      <span className='flex min-w-0 flex-1 flex-col gap-0.5 break-keep'>
        <span className='font-semibold text-text-strong'>⚠️ 스포주의!</span>
        <span className='text-sm text-text-subtle'>
          결말 이야기가 있어요. 아직 안 읽었다면 책을 먼저 펼쳐 보세요.
        </span>
      </span>
      <span className='flex shrink-0 items-center gap-1 text-sm text-text-subtle'>
        <span className='group-open:hidden'>펼치기</span>
        <span className='hidden group-open:inline'>접기</span>
        <ChevronDown
          aria-hidden
          className='size-4 transition-transform group-open:rotate-180'
        />
      </span>
    </summary>
    <div className='border-t border-line-soft px-5 pt-5 pb-6'>{children}</div>
  </details>
);
