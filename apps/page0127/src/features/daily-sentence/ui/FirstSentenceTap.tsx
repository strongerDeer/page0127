'use client';

import { useEffect, useRef } from 'react';

/**
 * 서버에서 그린 당근이 React보다 먼저 보이는 동안의 첫 탭 한 번만 보관한다.
 * 문서 전체를 감시하지 않고 이 링크 또는 책 내부에서만 동작한다.
 * 준비되면 기존 클릭 경로를 그대로 사용해 모달, 오늘 결과 확인, 뽑기가 중복되지 않는다.
 */
const FIRST_TAP = `(function(script){
  var root=script.parentElement, status=script.previousElementSibling, pending, timer;
  function capture(e){
    var target=e.target.closest('[data-sentence-start]');
    if(!target || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    e.stopPropagation();
    if(pending) return;
    pending=target;
    status.hidden=false;
    if(target.href) timer=setTimeout(function(){
      release();
      if(target.isConnected) location.assign(target.href);
    },5000);
  }
  function release(){
    root.removeEventListener('click',capture,true);
    clearTimeout(timer);
    status.hidden=true;
    delete script.resume;
  }
  script.resume=function(){
    release();
    if(pending && pending.isConnected) pending.click();
  };
  root.addEventListener('click',capture,true);
})(document.currentScript);`;

export const FirstSentenceTap = ({ className }: { className: string }) => {
  const script = useRef<HTMLScriptElement & { resume?: () => void }>(null);
  useEffect(() => {
    const node = script.current;
    // 기존 비회원 결과를 먼저 읽어 온 뒤 아직 남은 버튼만 누른다.
    const frame = requestAnimationFrame(() => node?.resume?.());
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <>
      <span role='status' className={className} hidden suppressHydrationWarning>
        문장을 여는 중이에요
      </span>
      <script ref={script} dangerouslySetInnerHTML={{ __html: FIRST_TAP }} />
    </>
  );
};
