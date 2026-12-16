import { useEffect, useState } from 'react';

import {
  BookOpenCheck,
  Check,
  ChevronRight,
  Download,
  Grid3X3,
  LockKeyhole,
  Medal,
  Sparkles,
  Trophy,
} from 'lucide-react';

import { badgeIds, type BingoBadge } from './board';

import styles from './bingo.module.css';

const awards = {
  line: {
    name: '첫 빙고',
    hint: '가로, 세로, 대각선 중 한 줄 완성',
    icon: BookOpenCheck,
  },
  triple: {
    name: '세 줄의 기쁨',
    hint: '한 판에서 세 줄 이상 완성',
    icon: Sparkles,
  },
  full: {
    name: '빈칸 없는 서재',
    hint: '크기와 상관없이 한 판 전체 읽음 표시',
    icon: Grid3X3,
  },
  finish: {
    name: '예순네 권의 힘',
    hint: '도전 모드 8×8의 64칸 모두 완성',
    icon: Trophy,
  },
};

type Props = { earned: BingoBadge[]; open: () => void };

export const AwardButton = ({ earned, open }: Props) => {
  const finished = earned.includes('finish');
  return (
    <button
      className={styles.awardButton}
      onClick={open}
      data-finished={finished}
    >
      <Medal size={20} />
      {finished ? '64권 완주 인증서 · 배지' : '빙고 배지'}
      <span>
        {earned.length} / {badgeIds.length}
      </span>
      <ChevronRight size={16} />
    </button>
  );
};

export const Awards = ({
  year,
  earned,
  close,
}: {
  year: number;
  earned: BingoBadge[];
  close: () => void;
}) => {
  const finished = earned.includes('finish');
  const [preview, setPreview] = useState(finished);
  if (preview)
    return (
      <Certificate year={year} back={() => setPreview(false)} close={close} />
    );
  return (
    <>
      <div className={styles.findHead}>
        <b>
          {year}년 빙고 배지 · {earned.length}/{badgeIds.length}
        </b>
        <button onClick={close}>판으로 돌아가기</button>
      </div>
      <ul className={styles.medals}>
        {badgeIds.map((id) => {
          const { icon: Icon, name, hint } = awards[id];
          const unlocked = earned.includes(id);
          return (
            <li key={id} data-earned={unlocked} data-kind={id}>
              <span>
                <Icon size={24} strokeWidth={1.8} />
              </span>
              <div>
                <b>{name}</b>
                <small>{hint}</small>
              </div>
              {unlocked ? (
                <Check size={17} aria-label='획득' />
              ) : (
                <LockKeyhole size={15} aria-label='미획득' />
              )}
            </li>
          );
        })}
      </ul>
      {finished && (
        <button className={styles.primary} onClick={() => setPreview(true)}>
          <Trophy size={17} />
          완주 인증서 보기
        </button>
      )}
      <p>배지는 나만 볼 수 있어요. 판을 바꿔도 한 번 받은 배지는 남아요.</p>
    </>
  );
};

const Certificate = ({
  year,
  back,
  close,
}: {
  year: number;
  back: () => void;
  close: () => void;
}) => {
  const [name, setName] = useState('');
  const [image, setImage] = useState<{ name: string; url: string } | null>(
    null
  );
  useEffect(() => {
    let active = true;
    import('./certificate')
      .then(({ makeCertificate }) => {
        if (active) setImage({ name, url: makeCertificate(year, name) });
      })
      .catch(() => {
        if (active) setImage({ name, url: '' });
      });
    return () => {
      active = false;
    };
  }, [name, year]);
  const url = image?.name === name ? image.url : null;
  return (
    <>
      <div className={styles.findHead}>
        <b>완주 인증서</b>
        <button onClick={back}>
          <Medal size={16} />
          배지 보기
        </button>
      </div>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- Local data URL can be saved by long press.
        <img
          className={styles.preview}
          src={url}
          alt={year + '년 독서 빙고 64권 완주 인증서'}
        />
      ) : (
        <p role='status'>
          {url === null
            ? '인증서를 그리고 있어요…'
            : '이미지를 만들지 못했어요. 다시 시도해 주세요.'}
        </p>
      )}
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={16}
        aria-label='인증서에 표시할 이름'
        placeholder='이름 또는 닉네임 (선택)'
      />
      <p>
        이름은 인증서 이미지에만 들어가요.
        <br />
        저장이 안 되면 이미지를 길게 눌러 주세요.
      </p>
      <div className={styles.actions}>
        <button onClick={close}>판으로 돌아가기</button>
        {url && (
          <a
            className={styles.primary}
            href={url}
            download={'page0127-bingo-' + year + '-64.png'}
          >
            <Download size={16} />
            PNG 저장
          </a>
        )}
      </div>
    </>
  );
};
