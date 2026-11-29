import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { Button, PageContainer } from '@repo/ui';
import { ArrowLeft } from 'lucide-react';

import { createClient } from '@/shared/config/supabase/server';
import { getAdminUser } from '@/shared/lib/admin/assertAdmin';

import { AUTOBIOGRAPHY_MIN_BOOKS } from '@/entities/autobiography/model/gate';
import { getProfile } from '@/entities/profile/api/getProfile';

import { AutobiographyView } from '@/features/autobiography/ui/AutobiographyView';
import { GenerateAutobiographyButton } from '@/features/autobiography/ui/GenerateAutobiographyButton';

import type { ReadingAutobiography } from '@/entities/autobiography/model/types';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: '독서 자서전' };

/**
 * 독서 자서전 (Server Component)
 *
 * 처음엔 어드민만 연다(2026-11-29 HJ) — 어드민이 아니면 이 화면이 있다는 것도 숨긴다(404).
 * 가장 최근 자서전 한 권을 읽어 그린다. 없으면 쓰기 버튼만.
 */
const AutobiographyPage = async () => {
  const admin = await getAdminUser();
  if (!admin) notFound();

  const profile = await getProfile(admin.id);
  if (!profile?.username) redirect('/login');

  const supabase = await createClient();
  const { data } = await supabase
    .from('reading_autobiographies')
    .select('*')
    .eq('user_id', admin.id)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  const autobiography = data as ReadingAutobiography | null;

  return (
    <PageContainer>
      <Button asChild variant='outline' size='sm' className='mb-6'>
        <Link href={`/${profile.username}`}>
          <ArrowLeft className='h-4 w-4' />내 서재로
        </Link>
      </Button>

      {autobiography ? (
        <AutobiographyView
          autobiography={autobiography}
          actions={<GenerateAutobiographyButton hasExisting />}
        />
      ) : (
        <section className='mx-auto flex max-w-[680px] flex-col items-start gap-4 py-12'>
          <span className='text-xs tracking-wide text-text-subtle'>
            독서 자서전 · 어드민 미리 보기
          </span>
          <h1 className='text-balance font-serif text-3xl font-bold leading-snug text-text-strong'>
            끝까지 읽은 책을 읽은 순서대로 엮어요
          </h1>
          <p className='leading-relaxed text-text-body'>
            한 해가 한 장이 돼요. 권수·분야·별점은 기록에서 그대로 세고, 장
            제목과 글은 AI가 그 숫자를 보고 써요. 날짜가 있는 완독 기록이{' '}
            {AUTOBIOGRAPHY_MIN_BOOKS}권 넘고 2년 넘게 쌓여야 쓸 수 있어요.
          </p>
          <GenerateAutobiographyButton hasExisting={false} />
        </section>
      )}
    </PageContainer>
  );
};

export default AutobiographyPage;
