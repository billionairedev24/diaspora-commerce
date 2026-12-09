import { type KeyboardEvent, type ReactNode, type Ref } from 'react';

import { PaperPlaneRight } from '../icons';
import styles from './ChatComposer.module.css';

export interface ChatComposerProps {
  value: string;
  onChange: (value: string) => void;
  /** Enter (without Shift) or the send button. */
  onSubmit: () => void;
  placeholder: string;
  /** Accessible name of the message box. */
  ariaLabel: string;
  sendLabel: string;
  /** The box and the button are off (for example the day's allowance is spent). */
  disabled?: boolean;
  /** An answer is on its way: the button waits. */
  busy?: boolean;
  maxLength?: number;
  dir?: 'auto' | 'ltr' | 'rtl';
  /** The dictation button, shown inside the box beside the send button. */
  mic?: ReactNode;
  inputRef?: Ref<HTMLTextAreaElement>;
}

/**
 * The message box of an assistant (Lola): one rounded box that grows with the text, with the microphone and a round send
 * button inside it. Enter sends, Shift+Enter starts a new line.
 */
export function ChatComposer({ value, onChange, onSubmit, placeholder, ariaLabel, sendLabel, disabled, busy, maxLength = 1500, dir, mic, inputRef }: ChatComposerProps) {
  const canSend = !disabled && !busy && value.trim().length > 0;
  const keyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (canSend) onSubmit();
    }
  };
  return (
    <form
      className={styles.box}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (canSend) onSubmit();
      }}
    >
      <textarea
        ref={inputRef}
        className={styles.field}
        rows={1}
        dir={dir}
        value={value}
        maxLength={maxLength}
        placeholder={placeholder}
        aria-label={ariaLabel}
        disabled={disabled}
        onChange={(e) => onChange(e.currentTarget.value)}
        onKeyDown={keyDown}
      />
      <div className={styles.actions}>
        {mic}
        <button type="submit" className={styles.send} disabled={!canSend} aria-label={sendLabel}>
          <PaperPlaneRight weight="fill" aria-hidden />
        </button>
      </div>
    </form>
  );
}
