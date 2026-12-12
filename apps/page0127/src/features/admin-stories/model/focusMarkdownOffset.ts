/** Locate a source line using the same wrapping and font as the textarea. */
export const focusMarkdownOffset = (
  textarea: HTMLTextAreaElement,
  offset: number
) => {
  const style = getComputedStyle(textarea);
  const mirror = document.createElement('div');
  Object.assign(mirror.style, {
    position: 'fixed',
    top: '0',
    left: '0',
    visibility: 'hidden',
    pointerEvents: 'none',
    boxSizing: 'border-box',
    width: `${textarea.clientWidth}px`,
    padding: style.padding,
    font: style.font,
    lineHeight: style.lineHeight,
    letterSpacing: style.letterSpacing,
    tabSize: style.tabSize,
    wordBreak: style.wordBreak,
    whiteSpace: 'pre-wrap',
    overflowWrap: 'break-word',
  });
  const marker = document.createElement('span');
  marker.textContent =
    textarea.value.slice(offset).split('\n', 1)[0] || '\u200b';
  mirror.append(textarea.value.slice(0, offset), marker);
  document.body.append(mirror);
  const position = marker.offsetTop;
  mirror.remove();
  textarea.focus({ preventScroll: true });
  textarea.setSelectionRange(offset, offset);
  textarea.scrollTop = Math.max(0, position - textarea.clientHeight * 0.2);
};
