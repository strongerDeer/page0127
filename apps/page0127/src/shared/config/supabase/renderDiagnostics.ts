import { cache } from 'react';

import * as Sentry from '@sentry/nextjs';
import { randomUUID } from 'node:crypto';

import {
  supabaseDeployment,
  withSupabaseRenderContext,
} from './requestDiagnostics';

import type { SupabaseRenderContext } from './requestDiagnostics';

// React 캐시는 요청 단위다. Suspense 안에서 별도로 실행되는 컴포넌트도 이 값을 읽는다.
const getRender = cache(() => ({
  requestId: randomUUID(),
  renderStartedAt: new Date().toISOString(),
}));

export function withSupabaseRenderDiagnostics<T>(
  route: SupabaseRenderContext['route'],
  phase: SupabaseRenderContext['phase'],
  render: () => T
): T {
  const context = { ...getRender(), route, phase };

  return Sentry.withScope((scope) => {
    scope.setTag('supabase_render_id', context.requestId);
    scope.setContext('supabase_render', { ...context, ...supabaseDeployment });
    return withSupabaseRenderContext(context, render);
  });
}
