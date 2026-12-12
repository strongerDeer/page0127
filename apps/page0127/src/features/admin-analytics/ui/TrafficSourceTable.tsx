import {
  ArrowUpRight,
  CircleArrowRight,
  Globe,
  Link2,
  MessageCircle,
  Search,
} from 'lucide-react';

import { toSignupChannel } from '@/shared/lib/attribution/signupChannel';

import { formatMetric, type ReportTable } from '../lib/ga4Reports';
import { trafficSourceBrands } from './trafficSourceBrands';

const MEDIA = {
  '(none)': {
    icon: CircleArrowRight,
    label: '직접',
    style: 'bg-line/60 text-text-body',
  },
  organic: {
    icon: Search,
    label: '자연 검색',
    style: 'bg-emerald-100 text-emerald-900',
  },
  referral: {
    icon: Link2,
    label: '외부 링크',
    style: 'bg-primary/10 text-text-strong',
  },
  social: {
    icon: MessageCircle,
    label: 'SNS',
    style: 'bg-violet-100 text-violet-900',
  },
  cpc: {
    icon: ArrowUpRight,
    label: '유료 광고',
    style: 'bg-amber-100 text-amber-900',
  },
} as const;

const OTHER_SOURCES: Readonly<Record<string, string>> = {
  'news.hada.io': '긱뉴스',
  disquiet: '디스콰이엇',
};

export const TrafficSourceTable = ({ table }: { table: ReportTable }) => {
  if (table.rows.length === 0)
    return (
      <p className='text-xs text-text-subtle'>
        이 기간의 유입 출처 기록이 없어요.
      </p>
    );

  return (
    <table className='w-full table-fixed text-xs'>
      <caption className='sr-only'>
        방문 출처, 유입 유형 및 캠페인별 세션과 사용자
      </caption>
      <thead className='border-b border-line text-text-subtle'>
        <tr>
          <th scope='col' className='py-2 text-left font-medium'>
            출처 · 유입 유형
          </th>
          <th scope='col' className='w-12 py-2 text-right font-medium sm:w-24'>
            세션
          </th>
          <th scope='col' className='w-12 py-2 text-right font-medium sm:w-24'>
            사용자
          </th>
        </tr>
      </thead>
      <tbody className='divide-y divide-line'>
        {table.rows.map((row) => {
          const [source = '', medium = '', campaign = ''] = row.raw;
          const channel = toSignupChannel({ source, medium });
          const direct = source === '(direct)' || channel === '직접 방문';
          const missingSource = !source || source === '(not set)';
          const sourceName = direct
            ? '직접 방문'
            : missingSource
              ? '출처 미상'
              : channel === '기타 사이트'
                ? Object.hasOwn(OTHER_SOURCES, source)
                  ? OTHER_SOURCES[source]
                  : row.labels[0]
                : channel;
          const kind = Object.hasOwn(MEDIA, medium)
            ? MEDIA[medium as keyof typeof MEDIA]
            : {
                icon: Globe,
                label: medium === '(not set)' || !medium ? '유형 미상' : medium,
                style: 'bg-line/60 text-text-body',
              };
          const brand = trafficSourceBrands[channel];
          const Icon = kind.icon;
          const customCampaign = campaign && !/^\(.*\)$/.test(campaign);
          const details = [
            !direct && kind.label,
            !direct && !missingSource && source !== sourceName && source,
            customCampaign && `캠페인 ${row.labels[2]}`,
          ]
            .filter(Boolean)
            .join(' · ');
          return (
            <tr key={JSON.stringify(row.raw)}>
              <th scope='row' className='py-2 pr-2 text-left font-normal'>
                <span className='flex items-center gap-2'>
                  <span
                    className={`inline-flex size-6 shrink-0 items-center justify-center rounded-md ${brand ? 'bg-muted text-text-strong' : kind.style}`}
                  >
                    {brand ? (
                      <svg
                        aria-hidden
                        viewBox='0 0 24 24'
                        className='size-3.5'
                        fill={brand.fill}
                      >
                        <path d={brand.path} />
                      </svg>
                    ) : (
                      <Icon aria-hidden className='size-3.5' />
                    )}
                  </span>
                  <span
                    className='min-w-0 truncate'
                    title={details ? `${sourceName} · ${details}` : sourceName}
                  >
                    <span className='font-medium text-text-strong'>
                      {sourceName}
                    </span>
                    {details && (
                      <span className='text-text-subtle'> · {details}</span>
                    )}
                  </span>
                </span>
              </th>
              <td className='py-2 text-right tabular-nums'>
                {formatMetric(row.values[0], 'int')}
              </td>
              <td className='py-2 text-right tabular-nums'>
                {formatMetric(row.values[1], 'int')}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
};
