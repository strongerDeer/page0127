import styles from './PublicBookShelf.module.css';

// 책등이 바로 왼쪽에 있을 때만 그림자를 드리운다. 줄바꿈·지연 로딩 이후에도
// 실제 배치로 판단한다. hover로 움직이는 동안은 원래 선반 위치를 쓴다.
export function observeCoverShadows(list: HTMLUListElement | null) {
  if (!list) return;
  const observer = new ResizeObserver(() => {
    const covers = Array.from(
      list.querySelectorAll<HTMLElement>('.' + styles.coverItem)
    );
    const starts = covers.map((cover) => {
      const item = cover.parentElement;
      const left = item?.previousElementSibling?.lastElementChild;
      if (
        !item ||
        cover.previousElementSibling ||
        !(left instanceof HTMLElement) ||
        !left.classList.contains(styles.spineItem) ||
        left.offsetTop + left.offsetHeight !==
          cover.offsetTop + cover.offsetHeight
      )
        return null;
      return cover.offsetHeight - left.offsetHeight;
    });
    covers.forEach((cover, i) => {
      const start = starts[i];
      if (start === null) cover.style.removeProperty('--cast-start');
      else cover.style.setProperty('--cast-start', start + 'px');
    });
  });
  // 더 보기, 필터, 가상 스크롤로 바뀐 칸과 지연 로딩으로 달라진 폭을 추적한다.
  const trackItems = () => {
    observer.disconnect();
    if (!list.querySelector('.' + styles.coverItem)) return;
    observer.observe(list);
    for (const item of list.children) observer.observe(item);
  };
  const changes = new MutationObserver(trackItems);
  changes.observe(list, { childList: true });
  trackItems();
  return () => {
    changes.disconnect();
    observer.disconnect();
  };
}
