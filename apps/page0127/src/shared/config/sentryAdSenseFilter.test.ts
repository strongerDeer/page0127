import { describe, expect, it } from 'vitest';

import { isAdSenseRscDisconnect } from './sentryAdSenseFilter';

const mobile =
  'Mozilla/5.0 (Linux; Android 4.0.4) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.8127.107 Mobile Safari/537.36';
const infeed = mobile.replace('Gecko)', 'Gecko; GoogleAdSenseInfeed)');
const productionError = new Error(
  'Minified React error #412; visit https://react.dev/errors/412 for the full message or use the non-minified dev environment for full errors and additional helpful warnings.'
);

describe('isAdSenseRscDisconnect', () => {
  it('GoogleAdSenseInfeed의 React #412를 거른다', () => {
    expect(isAdSenseRscDisconnect(productionError, infeed)).toBe(true);
  });

  it('일반 모바일 브라우저와 다른 봇의 React #412는 보고한다', () => {
    for (const ua of [
      mobile,
      'Googlebot/2.1',
      '',
      'GoogleAdSenseInfeedExtra',
    ]) {
      expect(isAdSenseRscDisconnect(productionError, ua)).toBe(false);
    }
  });

  it('풀어 쓴 오류는 수집기와 RSC 스택이 모두 일치해야 거른다', () => {
    const error = new Error('Connection closed.');
    expect(isAdSenseRscDisconnect(error, infeed)).toBe(false);
    error.stack =
      'Error: Connection closed.\n    at close (react-server-dom-webpack-client.browser.development.js:5008:1)';
    expect(isAdSenseRscDisconnect(error, infeed)).toBe(true);
    expect(isAdSenseRscDisconnect(error, mobile)).toBe(false);
  });

  it('같은 수집기의 다른 오류와 알 수 없는 값은 보고한다', () => {
    for (const error of [
      new Error('Minified React error #4120;'),
      new Error('Failed to fetch'),
      null,
      productionError.message,
    ]) {
      expect(isAdSenseRscDisconnect(error, infeed)).toBe(false);
    }
  });
});
