import { toKstDateKey } from '@/shared/lib/date';

export const PUBLIC_RENDER_PREFIX = '/public-render';
export const PUBLIC_HOME_RENDER_PAGE = '/(public)/public-render/home/[window]';
export const PUBLIC_CALENDAR_RENDER_PAGE =
  '/public-render/calendar/[day]/[view]';

export const PUBLIC_HOME_WINDOW_MS = 120_000;

export const publicHomeRenderPath = (now: Date) =>
  `${PUBLIC_RENDER_PREFIX}/home/${Math.floor(now.getTime() / PUBLIC_HOME_WINDOW_MS)}`;

export const publicCalendarRenderPath = (
  now: Date,
  view: 'calendar' | 'list'
) => `${PUBLIC_RENDER_PREFIX}/calendar/${toKstDateKey(now)}/${view}`;
