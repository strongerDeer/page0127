// 서버 HTML과 React가 연결되는 사이의 클릭 하나만 이 프레임에 보관한다.
// 책 정보나 사용자 입력을 스크립트에 삽입하지 않고 저장소에도 남기지 않는다.
export type RoomTapFrame = HTMLDivElement & { takeRoomTap?: () => string | undefined };

export const ROOM_FIRST_TAP = `(function () {
  var frame = document.currentScript && document.currentScript.parentElement;
  if (!frame) return;
  var book;
  function remember(event) {
    book = !event.defaultPrevented && event.target instanceof Element && event.target.closest('[data-book-id]');
  }
  function cancel() { book = null; }
  frame.addEventListener('click', remember);
  frame.addEventListener('pointerdown', cancel);
  frame.addEventListener('pointercancel', cancel);
  frame.takeRoomTap = function () {
    frame.removeEventListener('click', remember);
    frame.removeEventListener('pointerdown', cancel);
    frame.removeEventListener('pointercancel', cancel);
    delete frame.takeRoomTap;
    if (book && frame.contains(book)) return book.getAttribute('data-book-id');
  };
})();`;
