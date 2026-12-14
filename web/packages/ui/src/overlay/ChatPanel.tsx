'use client';

import { Close, Content, Description, Portal, Root, Title } from '@radix-ui/react-dialog';
import { type ReactNode } from 'react';

import { cx } from '../cx';
import { X } from '../icons';
import styles from './ChatPanel.module.css';
import { useReturnFocus } from './useReturnFocus';

export interface ChatPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Accessible name of the panel (also the heading when no `header` is given). */
  title: ReactNode;
  description?: ReactNode;
  /** Replaces the plain title row (avatar and name). The title stays available to screen readers. */
  header?: ReactNode;
  closeLabel?: string;
  /** Called when Esc is pressed; `preventDefault()` keeps the panel open (the composer uses it to stop dictation first). */
  onEscapeKeyDown?: (event: KeyboardEvent) => void;
  className?: string;
  children?: ReactNode;
}

/**
 * Chat window anchored to the bottom end corner above a floating launcher (the WhatsApp pattern): a dialog with a focus trap,
 * Esc to close and focus returned to the launcher. It is a window beside the page, not a modal: the page behind stays clickable and
 * undimmed, and a click on it does not close the chat (each app folds it away when the shopper goes to another page). On phones it is
 * a full-height sheet, safe-area aware. Placement uses logical properties, so it sits bottom-left in right-to-left languages.
 */
export function ChatPanel({ open, onOpenChange, title, description, header, closeLabel = 'Close', onEscapeKeyDown, className, children }: ChatPanelProps) {
  const returnFocus = useReturnFocus(open);
  return (
    <Root open={open} onOpenChange={onOpenChange} modal={false}>
      <Portal>
        <Content className={cx(styles.panel, className)} onCloseAutoFocus={returnFocus} onEscapeKeyDown={onEscapeKeyDown} onInteractOutside={(e) => e.preventDefault()} data-testid="chat-panel">
          <div className={styles.head}>
            {header}
            <Title className={header ? 'at-visually-hidden' : styles.title}>{title}</Title>
            <Close className={styles.close} aria-label={closeLabel}>
              <X size={20} aria-hidden />
            </Close>
          </div>
          <Description className="at-visually-hidden">{description ?? title}</Description>
          <div className={styles.body}>{children}</div>
        </Content>
      </Portal>
    </Root>
  );
}
