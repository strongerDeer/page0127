import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { apiClient } from '@/shared/api/client';

import { BookImportFlow } from './BookImportFlow';

import type { MatchResponse } from '../model/types';
import type { ProviderBook } from '@/entities/book';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import type { AxiosAdapter } from 'axios';

const book = (
  isbn: string,
  title: string,
  author: string,
  publisher = '출판사'
): ProviderBook => ({
  isbn,
  title,
  subTitle: null,
  author,
  publisher,
  pubDate: null,
  description: '',
  category: '',
  coverImage: '',
  spineImage: null,
  backImage: null,
  page: null,
  toc: null,
  dimensions: null,
  source: 'yes24',
  providerItemId: null,
  providerLink: '',
});

// 붙여넣을 표 4줄에 대한 가짜 매칭 결과 — 찾음 / 골라야 함 / 이미 서재에 / 못 찾음
const MATCH: MatchResponse = {
  results: [
    {
      candidates: [
        book('9788934985068', '팩트풀니스', '한스 로슬링', '김영사'),
      ],
      picked: 0,
    },
    {
      candidates: [
        book('9791161571188', '불편한 편의점', '김호연', '나무옆의자'),
        book('9791161571652', '불편한 편의점 2', '김호연', '나무옆의자'),
      ],
      picked: null,
    },
    {
      candidates: [book('9788937460449', '데미안', '헤르만 헤세', '민음사')],
      picked: 0,
    },
    { candidates: [], picked: null },
  ],
  existing: { isbns: ['9788937460449'], providerItemIds: [] },
};

const mockAdapter = fn<AxiosAdapter>(async (config) => ({
  data: config.url?.endsWith('/match')
    ? MATCH
    : { added: 2, skipped: 0, failed: 0, omitted: [] },
  status: 200,
  statusText: 'OK',
  headers: {},
  config,
}));

const meta = {
  title: 'Features/Book/여러 권 한 번에 담기',
  component: BookImportFlow,
  parameters: { nextjs: { appDirectory: true } },
  // 스토리를 떠나면 원래 어댑터로 되돌린다 — 다른 스토리의 요청까지 가짜 응답을 받지 않게
  beforeEach: () => {
    const original = apiClient.defaults.adapter;
    mockAdapter.mockClear();
    apiClient.defaults.adapter = mockAdapter;
    return () => {
      apiClient.defaults.adapter = original;
    };
  },
} satisfies Meta<typeof BookImportFlow>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Input: Story = {};

/** 붙여넣고 "찾기"를 누른 뒤의 확인 화면 */
export const Review: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const textarea = canvas.getByLabelText('책 목록');
    await userEvent.click(textarea);
    await userEvent.paste(
      '제목\t저자\n팩트풀니스\t한스 로슬링\n불편한 편의점\t김호연\n데미안\t헤르만 헤세\n없는 책 제목\t누구'
    );
    await userEvent.click(canvas.getByRole('button', { name: '4권 찾기' }));

    await expect(
      await canvas.findByText('4권 중 1권을 찾았어요')
    ).toBeInTheDocument();
    await expect(
      canvas.getByText('어떤 책인지 골라 주세요')
    ).toBeInTheDocument();
    await expect(canvas.getByText('이미 서재에 있음')).toBeInTheDocument();
    await expect(
      canvas.getByRole('button', { name: '1권 서재에 담기' })
    ).toBeEnabled();
  },
};

export const VisibilityReview: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const popup = within(canvasElement.ownerDocument.body);
    const csv = [
      '제목,저자,공개',
      '팩트풀니스,한스 로슬링,공개',
      '불편한 편의점,김호연,',
      '데미안,헤르만 헤세,비공개',
      '없는 책 제목,누구,',
    ].join('\n');
    await userEvent.upload(
      canvas.getByLabelText('CSV 파일 올리기'),
      new File([csv], 'books.csv', { type: 'text/csv' })
    );
    await userEvent.click(
      await canvas.findByRole('button', { name: '4권 찾기' })
    );
    await userEvent.click(
      await canvas.findByRole('combobox', { name: '다른 책 고르기' })
    );
    await userEvent.click(
      await popup.findByRole('option', {
        name: '불편한 편의점 · 김호연 (나무옆의자)',
      })
    );

    const first = await canvas.findByRole('combobox', {
      name: '팩트풀니스 공개 범위',
    });
    const second = canvas.getByRole('combobox', {
      name: '불편한 편의점 공개 범위',
    });
    // 공개 범위가 비어 있으면 공개가 기본이다 (HJ 2026-12-05 A안)
    await expect(first).toHaveTextContent(/^공개$/);
    await expect(second).toHaveTextContent(/^공개$/);
    await expect(canvas.getByText('공개 2권 · 비공개 0권')).toBeInTheDocument();
    await expect(
      canvas.queryByRole('combobox', { name: '데미안 공개 범위' })
    ).not.toBeInTheDocument();

    // 한꺼번에 비공개로 바꾼 뒤 한 권만 다시 공개로
    await userEvent.click(canvas.getByRole('button', { name: '모두 비공개' }));
    await expect(
      await canvas.findByText('공개 0권 · 비공개 2권')
    ).toBeInTheDocument();
    await userEvent.click(
      await canvas.findByRole('combobox', { name: '불편한 편의점 공개 범위' })
    );
    await userEvent.click(await popup.findByRole('option', { name: /^공개$/ }));
    await userEvent.click(
      await canvas.findByRole('button', { name: '2권 서재에 담기' })
    );

    await waitFor(() => {
      const save = mockAdapter.mock.calls.find(
        ([config]) => config.url === '/books/import'
      );
      expect(save).toBeDefined();
      expect(JSON.parse(save![0].data as string)).toMatchObject({
        books: [
          { isbn: '9788934985068', is_public: false },
          { isbn: '9791161571188', is_public: true },
        ],
      });
    });
  },
};

export const StoppedBookReview: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const popup = within(canvasElement.ownerDocument.body);
    await userEvent.click(canvas.getByLabelText('책 목록'));
    await userEvent.paste(
      [
        '제목,저자,독서상태,시작일',
        '팩트풀니스,한스 로슬링,읽고 있는 책,2026-11-10',
        '불편한 편의점,김호연,중단한 책,2026-11-12',
        '데미안,헤르만 헤세,읽은 책,2026-11-01',
        '없는 책 제목,누구,읽고 싶은 책,',
      ].join('\n')
    );
    await userEvent.click(canvas.getByRole('button', { name: '4권 찾기' }));
    await userEvent.click(
      await canvas.findByRole('combobox', { name: '다른 책 고르기' })
    );
    await userEvent.click(
      await popup.findByRole('option', {
        name: '불편한 편의점 · 김호연 (나무옆의자)',
      })
    );

    const action = await canvas.findByRole('combobox', {
      name: '불편한 편의점의 중단 기록 처리',
    });
    await expect(canvas.getByText('시작일 2026-11-12')).toBeInTheDocument();
    await expect(
      canvas.getByRole('button', { name: '1권 서재에 담기' })
    ).toBeDisabled();

    await userEvent.click(action);
    await userEvent.click(
      await popup.findByRole('option', { name: '담지 않기' })
    );
    await expect(
      await canvas.findByRole('button', { name: '1권 서재에 담기' })
    ).toBeEnabled();

    await userEvent.click(action);
    await userEvent.click(
      await popup.findByRole('option', { name: '읽는 중으로 담기' })
    );
    await expect(
      await canvas.findByRole('button', { name: '2권 서재에 담기' })
    ).toBeEnabled();
  },
};

export const ImportResults: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const popup = within(canvasElement.ownerDocument.body);
    await userEvent.click(canvas.getByLabelText('책 목록'));
    await userEvent.paste(
      [
        '제목,저자,한줄평',
        '팩트풀니스,한스 로슬링,"첫 줄\n둘째 줄"',
        '',
        '불편한 편의점 (내 기록),김호연,',
        '데미안,헤르만 헤세,',
        '없는 책 제목,누구,',
      ].join('\n')
    );
    await userEvent.click(canvas.getByRole('button', { name: '4권 찾기' }));
    await userEvent.click(
      await canvas.findByRole('combobox', { name: '다른 책 고르기' })
    );
    await userEvent.click(
      await popup.findByRole('option', {
        name: '불편한 편의점 · 김호연 (나무옆의자)',
      })
    );

    mockAdapter.mockImplementationOnce(async (config) => ({
      data: {
        added: 1,
        skipped: 0,
        failed: 1,
        omitted: [{ isbn: '9791161571188', reason: 'lookupFailed' }],
      },
      status: 201,
      statusText: 'Created',
      headers: {},
      config,
    }));
    await userEvent.click(
      await canvas.findByRole('button', { name: '2권 서재에 담기' })
    );

    await expect(
      await canvas.findByRole('heading', { name: '가져오기 결과' })
    ).toHaveFocus();
    await expect(
      canvas.getByText('서재에 담은 책 1권 · 담지 않은 책 3권')
    ).toBeInTheDocument();
    const [failed, existing, notFound] = within(
      canvas.getByRole('list', { name: '담지 않은 책' })
    ).getAllByRole('listitem');
    await expect(failed).toHaveTextContent(
      /원본 5번째 줄.*불편한 편의점 \(내 기록\).*저장할 때 책 정보를 불러오지 못했어요/
    );
    await expect(existing).toHaveTextContent(
      /원본 6번째 줄.*데미안.*이미 서재에 있어요/
    );
    await expect(notFound).toHaveTextContent(
      /원본 7번째 줄.*없는 책 제목.*일치하는 책을 찾지 못했어요/
    );
    await expect(
      canvas.getByRole('link', { name: '서재로 가기' })
    ).toHaveAttribute('href', '/books');
  },
};

export const NothingSelectedResults: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByLabelText('책 목록'));
    await userEvent.paste(
      '제목\n팩트풀니스\n불편한 편의점\n데미안\n없는 책 제목'
    );
    await userEvent.click(canvas.getByRole('button', { name: '4권 찾기' }));
    await userEvent.click(
      await canvas.findByRole('checkbox', { name: '팩트풀니스 담기' })
    );
    await userEvent.click(canvas.getByRole('button', { name: '결과 보기' }));

    await expect(
      await canvas.findByText('서재에 담은 책 0권 · 담지 않은 책 4권')
    ).toBeInTheDocument();
    await expect(
      canvas.getByText('가져올 책에서 제외했어요.')
    ).toBeInTheDocument();
    await expect(
      canvas.getByText('후보에서 책을 고르지 않았어요.')
    ).toBeInTheDocument();
    await expect(mockAdapter).toHaveBeenCalledTimes(1);
  },
};
