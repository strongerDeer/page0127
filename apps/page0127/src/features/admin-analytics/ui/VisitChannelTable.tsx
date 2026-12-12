'use client';

import { useState } from 'react';

import { adminInk } from '@/shared/lib/admin/adminChartColors';
import { buildDonutSlices, REST_KEY } from '@/shared/lib/admin/donutSlices';
import { DonutRing } from '@/shared/ui/AdminDonutShare';

import { formatMetric, type ReportTable } from '../lib/ga4Reports';

export const VisitChannelTable = ({
  table,
  totalSessions,
}: {
  table: ReportTable;
  totalSessions?: number;
}) => {
  const [hoveredSlice, setHoveredSlice] = useState<string | null>(null);
  const rows = table.rows.toSorted((a, b) => b.values[0] - a.values[0]);
  const listedSessions = rows.reduce((total, row) => total + row.values[0], 0);
  const total =
    totalSessions && totalSessions >= listedSessions
      ? totalSessions
      : listedSessions;

  const channels = rows.map((row) => ({
    key: row.raw[0],
    label: row.labels[0],
    value: row.values[0],
  }));
  const missing = total - listedSessions;
  const displayChannels =
    missing > 0
      ? [...channels, { key: REST_KEY, label: '그 외 채널', value: missing }]
      : channels;
  const leading = channels.slice(0, 5);
  const rest = total - leading.reduce((sum, channel) => sum + channel.value, 0);
  const slices = buildDonutSlices(
    rest > 0
      ? [...leading, { key: REST_KEY, label: '기타', value: rest }]
      : leading,
    5
  ).map((slice) =>
    slice.key === REST_KEY ? { ...slice, color: adminInk.rest } : slice
  );
  const colors = new Map(slices.map((slice) => [slice.key, slice.color]));

  return (
    <section className='rounded-lg border border-line p-4 lg:pe-6'>
      <h3 className='text-sm font-semibold'>방문 채널</h3>
      {total > 0 && (
        <p className='sr-only'>
          {total === totalSessions ? '전체' : '표에 집계된'}{' '}
          {formatMetric(total, 'int')}세션
        </p>
      )}
      {rows.length > 0 ? (
        <div className='mt-2 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 lg:gap-x-10'>
          {slices.length > 0 && (
            <div aria-hidden>
              <DonutRing
                slices={slices}
                value={total}
                size='large'
                onSliceHover={setHoveredSlice}
                label={total === totalSessions ? '전체 세션' : '표의 세션'}
              />
            </div>
          )}
          <div className='min-w-0 flex-[1_1_12rem]'>
            <table className='w-full text-xs'>
              <caption className='sr-only'>방문 채널별 세션 수와 비중</caption>
              <thead className='border-b border-line text-text-subtle'>
                <tr>
                  <th scope='col' className='py-1.5 text-left font-medium'>
                    채널
                  </th>
                  <th scope='col' className='py-1.5 text-right font-medium'>
                    세션
                  </th>
                  <th scope='col' className='py-1.5 text-right font-medium'>
                    비중
                  </th>
                </tr>
              </thead>
              <tbody className='divide-y divide-line'>
                {displayChannels.map((channel) => (
                  <tr
                    key={channel.key}
                    className={
                      channel.value > 0 &&
                      hoveredSlice ===
                        (colors.has(channel.key) ? channel.key : REST_KEY)
                        ? 'bg-muted'
                        : 'hover:bg-muted'
                    }
                  >
                    <th
                      scope='row'
                      className='py-1.5 pr-2 text-left font-medium'
                    >
                      <span className='flex items-center gap-1.5'>
                        <span
                          aria-hidden
                          className='size-2 shrink-0 rounded-full'
                          style={{
                            backgroundColor:
                              colors.get(channel.key) ?? adminInk.rest,
                          }}
                        />
                        <span>{channel.label}</span>
                      </span>
                    </th>
                    <td className='py-1.5 text-right font-semibold tabular-nums'>
                      {formatMetric(channel.value, 'int')}
                    </td>
                    <td className='py-1.5 pl-3 text-right text-text-subtle tabular-nums'>
                      {total > 0
                        ? formatMetric(channel.value / total, 'percent')
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <p className='mt-2 text-xs text-text-subtle'>
          선택한 기간의 방문 채널 기록이 없어요.
        </p>
      )}
    </section>
  );
};
