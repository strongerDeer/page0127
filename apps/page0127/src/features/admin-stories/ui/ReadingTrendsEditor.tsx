'use client';

import { useCallback, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

import { Pencil } from 'lucide-react';

import { ReadingTrendsPreview } from '@/entities/story/ui/readingTrends2026/ReadingTrendsPreview';

import { TITLE_MAX } from '../model/storyForm';

import type { ReadingTrendsTextField } from '@/entities/story/ui/readingTrends2026/ReadingTrends2026';
import type { ReadingTrendsProse } from '@/entities/story/ui/readingTrends2026/readingTrendsDraft';

import styles from './readingTrendsEditor.module.css';

type Props = {
  title: string;
  prose: ReadingTrendsProse;
  onTitleChange: (value: string) => void;
  onParagraphChange: (paragraph: number, value: string) => void;
};

const InlineTextField = ({
  field,
  value,
  className,
  paragraphId,
  display,
  commit,
}: ReadingTrendsTextField & { commit: (value: string) => void }) => {
  const [editing, setEditing] = useState(false);
  const restoreFocus = useRef(false);
  const isTitle = field === 'title';
  const label = isTitle ? '제목 편집' : '문단 편집';
  const Block = isTitle ? 'h1' : 'p';

  // Mount and focus within the tap so Safari can open the system keyboard.
  const open = () => flushSync(() => setEditing(true));

  const focusInput = useCallback((input: HTMLTextAreaElement | null) => {
    if (!input) return;
    resizeInput(input);
    input.focus({ preventScroll: true });
    input.setSelectionRange(input.value.length, input.value.length);
  }, []);

  return (
    <div
      className={styles.field}
      data-report-editable=''
      onClick={(event) => {
        if (editing || !(event.target instanceof Element)) return;
        if (
          event.target.closest('a,button') ||
          window.getSelection()?.isCollapsed === false
        )
          return;
        open();
      }}
    >
      {editing ? (
        <Block id={paragraphId} className={className}>
          <textarea
            ref={focusInput}
            aria-label={label}
            defaultValue={value}
            rows={isTitle ? 1 : 3}
            enterKeyHint={isTitle ? 'done' : undefined}
            maxLength={isTitle ? TITLE_MAX : undefined}
            className={styles.input}
            onChange={(event) => {
              resizeInput(event.currentTarget);
              const text = event.currentTarget.value;
              commit(isTitle ? text.replace(/\r?\n/g, ' ') : text);
            }}
            onBlur={() => setEditing(false)}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing || event.keyCode === 229)
                return;
              if (
                event.key === 'Escape' ||
                (event.key === 'Enter' &&
                  (isTitle || event.ctrlKey || event.metaKey))
              ) {
                event.preventDefault();
                restoreFocus.current = true;
                event.currentTarget.blur();
              }
            }}
          />
        </Block>
      ) : (
        <>
          <button
            ref={(button) => {
              if (button && restoreFocus.current) {
                restoreFocus.current = false;
                button.focus({ preventScroll: true });
              }
            }}
            type='button'
            aria-label={label}
            className={styles.trigger}
            onClick={open}
          >
            <Pencil size={13} aria-hidden />
          </button>
          {value.trim() ? (
            display
          ) : (
            <Block id={paragraphId} className={styles.empty}>
              {isTitle ? '제목 입력' : '문단 입력'}
            </Block>
          )}
        </>
      )}
    </div>
  );
};

const resizeInput = (input: HTMLTextAreaElement) => {
  if (CSS.supports('field-sizing', 'content')) return;
  input.style.height = 'auto';
  input.style.height = `${input.scrollHeight}px`;
};

export const ReadingTrendsEditor = ({
  title,
  prose,
  onTitleChange,
  onParagraphChange,
}: Props) => (
  <div className='-mx-10 min-w-0 sm:mx-0'>
    <ReadingTrendsPreview
      title={title}
      prose={prose}
      renderTextField={(text) => (
        <InlineTextField
          {...text}
          commit={(value) => {
            if (text.field === 'title') onTitleChange(value);
            else onParagraphChange(text.field, value);
          }}
        />
      )}
    />
  </div>
);
