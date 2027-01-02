'use client';

import { createElement, Fragment, useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';

import reportLayout from './reportLayout.json';

import type { ReadingTrendsProse } from './readingTrendsDraft';
import type { KeyboardEvent, ReactNode, SyntheticEvent } from 'react';

import './reading-trends.css';

type ReportTag =
  | 'a'
  | 'aside'
  | 'b'
  | 'br'
  | 'button'
  | 'dd'
  | 'details'
  | 'div'
  | 'dl'
  | 'dt'
  | 'em'
  | 'figcaption'
  | 'figure'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'h4'
  | 'header'
  | 'i'
  | 'img'
  | 'li'
  | 'ol'
  | 'p'
  | 'section'
  | 'small'
  | 'span'
  | 'strong'
  | 'summary'
  | 'u'
  | 'ul';

type Section =
  | string
  | {
      tag: ReportTag | 'millieShare';
      props?: Record<
        string,
        string | number | boolean | Record<string, string>
      >;
      children?: Section[];
      paragraph?: number;
      draftText?: string;
      tiles?: number;
      annualCount?: number;
    };

// This layout is bundled with the approved report. Editor text is never used as markup or attributes.
const sections = reportLayout as Section[];
const shops = ['kyobo', 'yes24', 'aladin'] as const;
type Shop = (typeof shops)[number];
const shopNames = { kyobo: '교보문고', yes24: '예스24', aladin: '알라딘' };
const genreNames = ['소설', '경제·경영', '인문', '에세이', '자기계발', '그 외'];
const genreCounts = [
  [27, 12, 14, 9, 13, 25],
  [30, 11, 17, 8, 10, 24],
  [34, 16, 16, 9, 9, 16],
];

const MillieShare = () => (
  <figure className='millie-share'>
    <figcaption>가장 많이 담은 열 권 중 아홉 권은 소설</figcaption>
    <small>밀리의서재 회원의 서재 담기 횟수 기준 · 2026년 1~10월</small>
    <div className='millie-share-row'>
      <div>
        소설 <strong>9권</strong>
      </div>
      <div className='millie-spines' aria-hidden='true'>
        {Array.from({ length: 10 }, (_, i) => (
          <i key={i} />
        ))}
      </div>
      <div>
        그 외 <strong>1권</strong>
      </div>
    </div>
    <small>
      <a href='https://company.millie.co.kr/pr/319/'>
        자료 kt 밀리의서재 독서 트렌드 리포트 2026
      </a>
      <span>재구성 page0127.</span>
    </small>
  </figure>
);

const arrowIndex = (key: string, index: number, length: number) => {
  switch (key) {
    case 'ArrowLeft':
      return (index + length - 1) % length;
    case 'ArrowRight':
      return (index + 1) % length;
    case 'Home':
      return 0;
    case 'End':
      return length - 1;
    default:
      return null;
  }
};

const fromHash = (hash: string): Shop | undefined =>
  shops.find((shop) => hash === '#' + shop);

type Props = {
  title: string;
  prose: ReadingTrendsProse;
  renderTextField?: (field: ReadingTrendsTextField) => ReactNode;
};

export type ReadingTrendsTextField = {
  field: 'title' | number;
  value: string;
  paragraphId?: string;
  className?: string;
  display: ReactNode;
};

export const ReadingTrends2026 = ({ title, prose, renderTextField }: Props) => {
  const root = useRef<HTMLElement>(null);
  const [shop, setShop] = useState<Shop>();
  const [announcement, setAnnouncement] = useState('');
  const [age, setAge] = useState(0);
  const [vote, setVote] = useState(0);
  const [genre, setGenre] = useState<number | null>(null);

  const showShop = (next: Shop | undefined, previous?: Shop) => {
    setShop(next);
    const selected = next ?? previous;
    setAnnouncement(
      selected
        ? shopNames[selected] + (next ? ' 종합 판매 1~10위 펼침' : ' 접힘')
        : ''
    );
  };

  useEffect(() => {
    const followHash = () => {
      const selected = fromHash(window.location.hash);
      if (!selected) return;
      showShop(selected);
      root.current?.querySelector<HTMLButtonElement>('#' + selected)?.focus({
        preventScroll: true,
      });
      root.current?.querySelector('#ranking-station')?.scrollIntoView();
    };
    followHash();
    window.addEventListener('hashchange', followHash);
    return () => window.removeEventListener('hashchange', followHash);
  }, []);

  const moveInGroup = (
    event: KeyboardEvent<HTMLButtonElement>,
    group: HTMLElement | null,
    selector: string,
    activate?: (index: number) => void
  ) => {
    if (!group) return;
    const buttons = Array.from(
      group.querySelectorAll<HTMLButtonElement>(selector)
    );
    const next = arrowIndex(
      event.key,
      buttons.indexOf(event.currentTarget),
      buttons.length
    );
    if (next === null || !buttons[next]) return;
    event.preventDefault();
    buttons[next].focus({ preventScroll: true });
    activate?.(next);
  };

  const clearGenre = () => {
    if (genre === null) return;
    root.current
      ?.querySelector<HTMLButtonElement>(`button[data-g="g${genre}"]`)
      ?.focus({
        preventScroll: true,
      });
    setGenre(null);
  };

  const cells = (year: number) => {
    const tiles = genreCounts[year].flatMap((total, category) =>
      Array.from({ length: total }, (_, index) => ({
        category,
        key: `${category}-${index}`,
      }))
    );
    const ordered =
      genre === null
        ? tiles
        : [
            ...tiles.filter(({ category }) => category === genre),
            ...tiles.filter(({ category }) => category !== genre),
          ];
    return ordered.map(({ category, key }) => (
      <i
        key={key}
        className={`g${category}${genre !== null && genre !== category ? ' dim14' : ''}`}
        aria-hidden='true'
      />
    ));
  };

  const render = (node: Section, key: number): ReactNode => {
    if (typeof node === 'string') return node;
    if (node.tag === 'millieShare') return <MillieShare key={key} />;

    const original = node.props ?? {};
    const id = typeof original.id === 'string' ? original.id : '';
    const className =
      typeof original.className === 'string' ? original.className : '';
    const controls =
      typeof original['aria-controls'] === 'string'
        ? original['aria-controls']
        : '';
    const props: Record<string, unknown> = { ...original, key };
    let content: ReactNode = node.children?.map(render);

    if (node.tag === 'h1') {
      const display = <h1 {...original}>{title}</h1>;
      return (
        <Fragment key={key}>
          {renderTextField
            ? renderTextField({ field: 'title', value: title, display })
            : display}
        </Fragment>
      );
    }
    if (node.paragraph !== undefined) {
      const editedParagraph = prose[node.paragraph];
      const markdown =
        editedParagraph !== undefined && editedParagraph !== node.draftText ? (
          <ReactMarkdown
            skipHtml
            allowedElements={['p', 'a', 'em', 'strong', 'br']}
            unwrapDisallowed
            components={{
              p: ({ children }) => (
                <p
                  className={['report-prose', className]
                    .filter(Boolean)
                    .join(' ')}
                >
                  {children}
                </p>
              ),
            }}
          >
            {editedParagraph}
          </ReactMarkdown>
        ) : null;
      const display = markdown ? (
        id ? (
          <div id={id}>{markdown}</div>
        ) : (
          markdown
        )
      ) : (
        createElement(node.tag, original, content)
      );
      return (
        <Fragment key={key}>
          {renderTextField
            ? renderTextField({
                field: node.paragraph,
                value: editedParagraph ?? node.draftText ?? '',
                paragraphId: id || undefined,
                className: className || undefined,
                display,
              })
            : display}
        </Fragment>
      );
    }

    if (node.tiles !== undefined) {
      content = cells(node.tiles);
      props['data-filtered'] = genre === null ? undefined : '';
    }
    if (node.annualCount !== undefined && genre !== null) {
      content = genreCounts[node.annualCount][genre] + '권';
    }
    if (className === 'meta15' && genre !== null) {
      const delta = genreCounts[2][genre] - genreCounts[1][genre];
      content =
        genreNames[genre] +
        ' · ' +
        (delta
          ? `전년 대비 ${delta > 0 ? '+' : '−'}${Math.abs(delta)}권`
          : '전년과 같아요');
    }
    if (className === 'hint14' && genre !== null) {
      content = '같은 분야를 다시 누르면 전체가 보여요.';
    }
    if (className === 'reset15') {
      props.hidden = genre === null;
      props.onClick = clearGenre;
    }
    if (id === 'waffle14') {
      props.onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
        if (event.key === 'Escape') clearGenre();
      };
    }
    if (node.tag === 'button' && typeof original['data-g'] === 'string') {
      const category = Number(original['data-g'].slice(1));
      props['aria-pressed'] = category === genre;
      props.onClick = () => setGenre(genre === category ? null : category);
    }

    if (id === 'announcement') content = announcement;
    if (id.startsWith('panel-')) props.hidden = id !== 'panel-' + shop;
    const storeButton = shops.find((name) => id === name);
    if (node.tag === 'button' && storeButton) {
      props['aria-expanded'] = storeButton === shop;
      props.onClick = () =>
        showShop(shop === storeButton ? undefined : storeButton, storeButton);
      props.onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
        if (event.key === 'Escape' && shop) showShop(undefined, shop);
        moveInGroup(event, event.currentTarget.closest('#switcher'), 'button');
      };
    }
    if (node.tag === 'button' && controls.startsWith('age16-')) {
      const selected = Number(controls.split('-').at(-1));
      props['aria-pressed'] = age === selected;
      props.onClick = () => setAge(selected);
      props.onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) =>
        moveInGroup(
          event,
          event.currentTarget.closest('#ages16'),
          'button[aria-controls^="age16-"]',
          setAge
        );
    }
    if (node.tag === 'button' && controls.startsWith('store17-')) {
      const selected = Number(controls.split('-').at(-1));
      props['aria-pressed'] = vote === selected;
      props.onClick = () => setVote(selected);
      props.onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) =>
        moveInGroup(
          event,
          event.currentTarget.closest('.award17'),
          'button[aria-controls^="store17-"]',
          setVote
        );
    }
    if (id === 'ages16') props.className = className + ' ready16';
    if (id === 'vote16') props.className = className + ' on17';
    if (id.startsWith('age16-') && id === 'age16-' + age)
      props.className = className + ' active16';
    if (id.startsWith('store17-') && id === 'store17-' + vote)
      props.className = className + ' show17';

    if (node.tag === 'img') {
      // Fixed, matched YES24 product images. Text labels remain when a cover cannot load.
      props.onError = (event: SyntheticEvent<HTMLImageElement>) => {
        const image = event.currentTarget;
        image.parentElement?.classList.add('fail');
        image.style.visibility = 'hidden';
      };
      return createElement('img', props);
    }
    return node.tag === 'br'
      ? createElement('br', props)
      : createElement(node.tag, props, content);
  };

  return (
    <article ref={root} data-story-article='' className='reading-trends-2026'>
      {sections.map(render)}
    </article>
  );
};
