// 진단 채널 구독은 Node 프로세스에서 한 번만 한다. Storybook/Edge에서는 로드하지 않는다.
export type TransportMarks = {
  traceId?: string;
  createdMs?: number;
  sendHeadersMs?: number;
  sentMs?: number;
  headersMs?: number;
  networkCode?: string;
};

type Pending = { start: number; marks: TransportMarks; finished?: boolean };
type RequestEvent = { request: { headers?: unknown } };

function subscribe() {
  const channels = process.getBuiltinModule?.('node:diagnostics_channel');
  if (!channels) return;
  const pending = new Map<string, Pending>();
  const requests = new WeakMap<object, Pending>();

  // Node 22의 Undici는 생성 시 헤더를 이름/값 쌍으로 제공한다. 직접 만든
  // traceparent만 대조하고 다른 헤더나 URL은 복사하거나 보관하지 않는다.
  channels.subscribe('undici:request:create', (event) => {
    if (!pending.size) return;
    try {
      const { request } = event as RequestEvent;
      const headers = request.headers;
      if (!Array.isArray(headers)) return;
      for (let i = 0; i < headers.length; i += 2) {
        if (headers[i] !== 'traceparent') continue;
        const entry = pending.get(headers[i + 1]);
        if (!entry || entry.marks.createdMs !== undefined) return;
        entry.marks.createdMs = Math.round(performance.now() - entry.start);
        requests.set(request, entry);
        return;
      }
    } catch {
      // 진단 채널의 예외는 프로세스까지 전파될 수 있다. 형식이 다르면 관측을 생략한다.
    }
  });

  // 병렬 요청은 같은 연결을 쓸 수 있으므로 호스트나 소켓으로 짝짓지 않는다.
  for (const [event, key] of [
    ['client:sendHeaders', 'sendHeadersMs'],
    ['request:bodySent', 'sentMs'],
    ['request:headers', 'headersMs'],
  ] as const) {
    channels.subscribe('undici:' + event, (message) => {
      if (!pending.size) return;
      try {
        const entry = requests.get((message as RequestEvent).request);
        if (entry && !entry.finished)
          entry.marks[key] ??= Math.round(performance.now() - entry.start);
      } catch {
        // 관측 실패가 실제 요청에 영향을 주지 않게 한다.
      }
    });
  }
  return pending;
}

function getPending() {
  const runtime = globalThis as typeof globalThis & {
    __page0127Transport?: ReturnType<typeof subscribe>;
  };
  return (runtime.__page0127Transport ??= subscribe());
}

// fetch의 TypeError.cause에는 주소, 인증 정보 등이 포함될 수 있어 코드만 허용한다.
const NETWORK_CODES = new Set([
  'ENOTFOUND',
  'EAI_AGAIN',
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
  'ENETUNREACH',
  'EHOSTUNREACH',
  'EPIPE',
  'CERT_HAS_EXPIRED',
  'ERR_TLS_CERT_ALTNAME_INVALID',
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'UND_ERR_CONNECT_TIMEOUT',
  'UND_ERR_HEADERS_TIMEOUT',
  'UND_ERR_SOCKET',
]);

function networkCode(error: unknown) {
  for (let i = 0; i < 3 && error && typeof error === 'object'; i++) {
    const { code, cause } = error as { code?: unknown; cause?: unknown };
    if (typeof code === 'string' && NETWORK_CODES.has(code)) return code;
    error = cause;
  }
}

export function prepareTransportAttempt(
  start: number,
  input: RequestInfo | URL,
  init?: RequestInit
) {
  const marks: TransportMarks = {};
  const headers = new Headers(
    init?.headers ?? (input instanceof Request ? input.headers : undefined)
  );
  let traceparent: string | undefined;
  let pending: ReturnType<typeof subscribe>;
  const entry: Pending = { start, marks };
  // 기존 추적 문맥을 덮어쓰거나 외부에서 받은 ID를 로그에 싣지 않는다.
  if (!headers.has('traceparent') && !headers.has('tracestate')) {
    const traceId = crypto.randomUUID().replaceAll('-', '');
    const spanId = crypto.randomUUID().replaceAll('-', '').slice(0, 16);
    traceparent = `00-${traceId}-${spanId}-00`;
    headers.set('traceparent', traceparent);
    marks.traceId = traceId;
    pending = getPending();
    pending?.set(traceparent, entry);
  }
  return {
    headers,
    marks,
    finish(error?: unknown) {
      entry.finished = true;
      if (traceparent) pending?.delete(traceparent);
      if (error) marks.networkCode = networkCode(error);
    },
  };
}
