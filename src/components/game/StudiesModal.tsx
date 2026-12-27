import { useState } from 'react';
import {
  RESEARCH_STUDIES,
  type ResearchTag,
} from '../../lib/notesData';
import { StudiesIcon } from '@/shared/ui/icons';
import { AcModalShell } from '@/shared/ui/primitives';

export interface StudiesModalProps {
  open: boolean;
  onClose: () => void;
}

type TagFilter = 'all' | ResearchTag;

const TAG_FILTERS: readonly { id: TagFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'mental-health', label: 'Mental Health' },
  { id: 'sleep', label: 'Sleep' },
  { id: 'breathwork', label: 'Breathwork' },
  { id: 'adherence', label: 'Adherence' },
] as const;

const TAG_BADGE_STYLES: Record<ResearchTag, { label: string; bg: string }> = {
  'mental-health': { label: 'Mental Health', bg: '#FDE8B0' },
  sleep: { label: 'Sleep', bg: '#D9E1F7' },
  breathwork: { label: 'Breathwork', bg: '#D5EEDB' },
  adherence: { label: 'Adherence', bg: '#FBD9CE' },
};

export function StudiesModal({ open, onClose }: StudiesModalProps) {
  const [activeTag, setActiveTag] = useState<TagFilter>('all');

  const filteredStudies =
    activeTag === 'all'
      ? RESEARCH_STUDIES
      : RESEARCH_STUDIES.filter((study) => study.tag === activeTag);

  return (
    <AcModalShell
      open={open}
      onClose={onClose}
      title="Studies & Why"
      subtitle="Peer-reviewed research guiding Steep & Pause's gentle design"
      icon={<StudiesIcon size={28} />}
      accentColor="#E6DDF7"
      maxWidthClass="max-w-2xl"
    >
      {/* Filter pills */}
      <div
        role="tablist"
        aria-label="Filter studies by topic"
        className="mb-4 flex flex-wrap gap-2"
      >
        {TAG_FILTERS.map((filter) => {
          const selected = activeTag === filter.id;
          return (
            <button
              key={filter.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveTag(filter.id)}
              className={`ac-pill-btn cursor-pointer px-3.5 py-1 text-xs font-bold ${
                selected
                  ? 'bg-[#F6C453] text-[#4A3525]'
                  : 'bg-[#FFFDF7] text-[#7D6452] hover:bg-[#FFF1B8] hover:text-[#4A3525]'
              }`}
            >
              {filter.label}
            </button>
          );
        })}
      </div>

      {/* Study cards */}
      <div className="space-y-3.5">
        {filteredStudies.map((study) => {
          const badge = TAG_BADGE_STYLES[study.tag];
          return (
            <article key={study.id} className="ac-card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className="inline-flex items-center rounded-full border-[1.8px] border-[#4A3525] px-2.5 py-0.5 text-[11px] font-extrabold text-[#4A3525]"
                  style={{ backgroundColor: badge.bg }}
                >
                  {badge.label}
                </span>
                <span className="rounded-full border border-[#4A3525]/25 bg-[#F7EFE0] px-2.5 py-0.5 text-[11px] font-extrabold text-[#7D6452] tabular-nums">
                  {study.year}
                </span>
              </div>

              <h3 className="font-display mt-2 text-base font-bold text-[#4A3525]">
                {study.citation}
              </h3>

              <p className="mt-1.5 text-xs leading-relaxed font-semibold text-[#7D6452] sm:text-sm">
                <strong className="font-extrabold text-[#4A3525]">
                  Key finding:
                </strong>{' '}
                {study.finding}
              </p>

              {/* How Steep & Pause Uses This */}
              <div className="mt-3 rounded-2xl border-2 border-dashed border-[#4A3525]/30 bg-[#FFFBF0] px-3.5 py-2.5">
                <p className="text-xs leading-relaxed font-semibold text-[#4A3525]">
                  <span className="mr-1.5 inline-block rounded-full border border-[#4A3525] bg-[#D5EEDB] px-2 py-0.5 text-[10px] font-extrabold tracking-wide uppercase">
                    How Steep &amp; Pause Uses This
                  </span>
                  {study.howAppUsesIt}
                </p>
              </div>

              <div className="mt-2.5 flex justify-end">
                <a
                  href={study.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-extrabold text-[#C87B3C] underline decoration-2 underline-offset-2 hover:text-[#4A3525]"
                >
                  View source ↗
                </a>
              </div>
            </article>
          );
        })}
      </div>
    </AcModalShell>
  );
}
