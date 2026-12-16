import { useState, useTransition } from 'react';

import { useRouter } from 'next/navigation';

import { Copy, Plus } from 'lucide-react';

import { postLabel, threadPostPath } from '@/entities/reader-bingo/sources';

import type { ThreadPostStats } from '@/entities/reader-bingo/moments';

import styles from './manager.module.css';

export type CreatePost = (value: string) => Promise<{ error: string | null }>;
const num = (n: number) => n.toLocaleString('ko-KR');
const rate = (n: number, total: number) =>
  total ? ((n * 100) / total).toFixed(1) + '%' : '—';

export const ThreadPosts = ({
  posts,
  current,
  createPost,
}: {
  posts: ThreadPostStats[];
  current: boolean;
  createPost: CreatePost;
}) => {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState('');
  const [error, setError] = useState('');
  const [pending, start] = useTransition();
  const [result, setResult] = useState<{
    code: string;
    url: string;
    copied: boolean;
  } | null>(null);

  function submit() {
    if (!postLabel(label) || pending) return;
    setError('');
    start(async () => {
      try {
        const reply = await createPost(label);
        if (reply.error) {
          setError(reply.error);
          return;
        }
        setLabel('');
        setOpen(false);
        setResult(null);
        router.refresh();
      } catch {
        setError(
          '링크 생성 여부를 확인할 수 없어요. 새로고침 후 목록을 확인해 주세요.'
        );
      }
    });
  }
  async function copy(code: string) {
    const url = new URL(threadPostPath(code), window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setResult({ code, url, copied: true });
    } catch {
      setResult({ code, url, copied: false });
    }
  }
  return (
    <section aria-label='스레드 게시글별 성과'>
      <div className={styles.bar}>
        <h2>스레드 게시글별 성과</h2>
        {current && (
          <button
            type='button'
            className={styles.primary}
            aria-expanded={open}
            disabled={pending}
            onClick={() => {
              setError('');
              setOpen(!open);
            }}
          >
            {!open && <Plus size={15} />}
            {open ? '닫기' : '새 링크 만들기'}
          </button>
        )}
      </div>
      {open && (
        <form
          className={styles.newPost}
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <label htmlFor='thread-post'>게시글 이름</label>
          <p>
            관리자만 볼 수 있는 이름이에요. 게시글마다 다른 링크를 사용해
            주세요.
          </p>
          <div>
            <input
              id='thread-post'
              value={label}
              maxLength={48}
              placeholder='예) 12월 16일 · 책 살 때만큼은'
              disabled={pending}
              onChange={(e) => {
                setLabel(e.target.value);
                setError('');
              }}
            />
            <button
              type='submit'
              className={styles.primary}
              disabled={pending || !postLabel(label)}
            >
              {pending ? '만드는 중…' : '링크 생성'}
            </button>
          </div>
          {error && <p role='alert'>{error}</p>}
        </form>
      )}
      <p className={styles.legend}>
        링크 방문은 글마다 한 브라우저를 한 번씩 셉니다. 참여·저장·가입은 이
        버전에서 처음 들어온 글에만 반영돼요.
      </p>
      <div className={styles.posts}>
        {posts.map((post) => {
          const general = post.code === 'general';
          return (
            <article key={post.code} aria-label={post.label}>
              <div className={styles.postHeading}>
                <div>
                  <h3>{post.label}</h3>
                  <small>
                    {general
                      ? '기본 링크 또는 식별할 수 없는 링크'
                      : new Date(post.createdAt).toLocaleDateString('ko-KR', {
                          timeZone: 'Asia/Seoul',
                        }) + ' 생성'}
                  </small>
                </div>
                {current && (
                  <button
                    type='button'
                    className={styles.copy}
                    aria-label={post.label + ' 링크 복사'}
                    onClick={() => copy(post.code)}
                  >
                    <Copy size={14} />
                    {general ? '기본 링크 복사' : '링크 복사'}
                  </button>
                )}
              </div>
              {result?.code === post.code && (
                <p className={styles.copyResult} role='status'>
                  {result.copied ? '복사했어요' : '이 주소를 복사해 주세요'}{' '}
                  <span>{result.url}</span>
                </p>
              )}
              <dl>
                <div>
                  <dt>링크 방문</dt>
                  <dd>{num(post.reach)}</dd>
                </div>
                <div>
                  <dt>첫 유입</dt>
                  <dd>{num(post.visitors)}</dd>
                </div>
                <div>
                  <dt>참여</dt>
                  <dd>
                    {num(post.participants)}
                    <small>{rate(post.participants, post.visitors)}</small>
                  </dd>
                </div>
                <div>
                  <dt>저장</dt>
                  <dd>{num(post.downloads)}</dd>
                </div>
                <div>
                  <dt>가입</dt>
                  <dd>
                    {num(post.signups)}
                    <small>비회원 {num(post.guests)}명</small>
                  </dd>
                </div>
                <div>
                  <dt>가입률</dt>
                  <dd>{rate(post.signups, post.guests)}</dd>
                </div>
              </dl>
            </article>
          );
        })}
      </div>
    </section>
  );
};
