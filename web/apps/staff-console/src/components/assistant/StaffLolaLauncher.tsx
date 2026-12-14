'use client';

import { Sparkle } from '@afrotransact/ui';
import { useState } from 'react';

import { useT } from '@/i18n/t';

import { StaffLolaSheet } from './StaffLolaSheet';

/** "Ask Lola": a button in the bottom corner of the staff console that opens the read-only assistant. */
export function StaffLolaLauncher() {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="fixed bottom-4 right-4 z-40 inline-flex items-center gap-2 rounded-pill border-0 bg-primary px-4 py-3 text-sm font-bold text-on-primary shadow-lg hover:bg-primary-hover max-[479px]:size-12 max-[479px]:justify-center max-[479px]:p-0"
          aria-label={t('st.lola.launch')}
          aria-haspopup="dialog"
          data-tour="lola-launcher"
        >
          <Sparkle size={18} weight="fill" aria-hidden /> <span className="max-[479px]:hidden">{t('st.lola.launch')}</span>
        </button>
      <StaffLolaSheet open={open} onOpenChange={setOpen} />
    </>
  );
}
