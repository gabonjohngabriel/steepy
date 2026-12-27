import type { StudyNote } from '../types/study.types';
import type { SleepCheckIn } from '@/features/wellness/types';

export type ResearchTag = 'mental-health' | 'sleep' | 'adherence' | 'breathwork';

export interface ResearchStudy {
  id: string;
  citation: string;
  year: number;
  finding: string;
  howAppUsesIt: string;
  tag: ResearchTag;
  url: string;
}

export const RESEARCH_STUDIES: readonly ResearchStudy[] = [
  {
    id: 'pmid-30552080',
    citation: 'Participatory Co-Design in Health Games (JMIR mHealth uHealth, PMID 30552080)',
    year: 2018,
    finding:
      'Users strongly prefer uplifting, non-punitive positive feedback without visibly losing progress, alongside meaningful customization.',
    howAppUsesIt:
      'Zero progress loss: guests who leave politely simply award 0 Beans without deducting existing Beans, stars, or streaks, and every shift earns 1–3 Cozy Stars.',
    tag: 'mental-health',
    url: 'https://pubmed.ncbi.nlm.nih.gov/30552080/',
  },
  {
    id: 'pmid-35612886',
    citation: 'Systematic Review of 99 mHealth Apps (JMIR, PMID 35612886)',
    year: 2022,
    finding:
      'Average adherence across 99 mHealth apps is only 56.0% (SD 24.4%); personalization, warmth, and playful gamification sustain long-term engagement.',
    howAppUsesIt:
      'Turns daily study, breathwork, and sleep check-ins into a tactile woodland café and 3D cutaway Theme Hotel with collectible decor and Nook-Miles-style wellness milestones.',
    tag: 'adherence',
    url: 'https://pubmed.ncbi.nlm.nih.gov/35612886/',
  },
  {
    id: 'fincham-2023',
    citation: 'Fincham et al., Breathwork RCT Meta-Analysis (Scientific Reports)',
    year: 2023,
    finding:
      'Randomized controlled trials show brief, structured breathwork significantly reduces acute stress, anxiety, and physiological arousal compared to controls.',
    howAppUsesIt:
      'Built-in 60-second Cyclic Sighing and 4-7-8 Sleep Breathing breaks pause all café timers, restore your Calm meter, and reward Beans.',
    tag: 'breathwork',
    url: 'https://doi.org/10.1038/s41598-022-27247-y',
  },
  {
    id: 'albulescu-2022',
    citation: 'Albulescu et al., Micro-Breaks Meta-Analysis (PLOS ONE)',
    year: 2022,
    finding:
      'Short micro-breaks under 10 minutes reliably boost vigor, lower fatigue, and sustain cognitive performance during demanding study or work sessions.',
    howAppUsesIt:
      '4-minute Review Shifts, Micro-Break nudges after 2 shifts, and bounded Focus Sip study breaks encourage rhythmic pacing instead of marathon cramming.',
    tag: 'mental-health',
    url: 'https://doi.org/10.1371/journal.pone.0272460',
  },
  {
    id: 'liu-2023',
    citation: 'Liu et al., University Student Burnout & Sleep Routine Study (BMC Medical Education)',
    year: 2023,
    finding:
      'Clustered academic workloads and late-night study routines are strongly associated with student burnout, sleep disruption, and lower mental well-being.',
    howAppUsesIt:
      'The Burnout Radar spots deadline clusters and late-night blocks, while the Bedtime Curfew ("Steepy Closed") protects your nightly sleep window.',
    tag: 'sleep',
    url: 'https://doi.org/10.1186/s12909-023-04316-y',
  },
  {
    id: 'barbayannis-2022',
    citation: 'Barbayannis et al., Academic Stress & Mental Well-Being in College Students (Frontiers in Psychology)',
    year: 2022,
    finding:
      'Higher perceived academic stress directly correlates with worse mental well-being and poorer sleep quality across college cohorts.',
    howAppUsesIt:
      'Evening Wind-Down nudges decaf herbal teas and untimed Relax Mode 90 minutes before bedtime, paired with the Morning Sleep Ritual and 7-Day Rhythm strip.',
    tag: 'sleep',
    url: 'https://doi.org/10.3389/fpsyg.2022.886344',
  },
  {
    id: 'madigan-curran-2020',
    citation: 'Madigan & Curran, Academic Burnout Meta-Analysis of 100,000+ Students (Educational Psychology Review)',
    year: 2020,
    finding:
      'Across more than 100,000 students, sustained academic burnout measurably lowers academic achievement and retention.',
    howAppUsesIt:
      'Makes overload visible early via your synced schedule and rewards rest, reading notes, and breathing equally alongside serving orders.',
    tag: 'mental-health',
    url: 'https://doi.org/10.1007/s10648-020-09533-1',
  },
] as const;

const CURATED_TIMESTAMP = '2026-01-01T00:00:00.000Z';

export const CURATED_CALM_NOTES: readonly StudyNote[] = [
  {
    id: 'curated-cyclic-sigh',
    title: 'Why 60s Cyclic Sighing Calms You Fast',
    category: 'calm',
    tags: ['breathwork', 'stress-relief', 'Fincham 2023'],
    content:
      'A double inhale through the nose followed by a slow, extended exhale signals your vagus nerve to slow your heart rate. Fincham et al. (2023) found in a meta-analysis of breathwork RCTs that brief structured breathing reliably lowers acute anxiety and stress. Even 60 seconds between tasks resets your focus.',
    createdAt: CURATED_TIMESTAMP,
    updatedAt: CURATED_TIMESTAMP,
    readCount: 0,
  },
  {
    id: 'curated-bedtime-buffer',
    title: 'Protecting Your Last Hour Before Bed',
    category: 'sleep',
    tags: ['sleep', 'wind-down', 'Liu 2023', 'Barbayannis 2022'],
    content:
      'Late-night cramming traps students in a stress-and-fatigue loop. Studies by Liu et al. (2023) and Barbayannis et al. (2022) link late-night academic routines and high perceived stress to poor sleep and lower mental well-being. Switching to Relax Mode and 4-7-8 breathing 90 minutes before bedtime lets your brain consolidate what you already learned.',
    createdAt: CURATED_TIMESTAMP,
    updatedAt: CURATED_TIMESTAMP,
    readCount: 0,
  },
  {
    id: 'curated-non-punitive',
    title: 'Why Kind Habits Outlast Harsh Streaks',
    category: 'calm',
    tags: ['self-compassion', 'habits', 'PMID 30552080'],
    content:
      'Harsh streak counters make one tired day feel like failure. Participatory co-design research (PMID 30552080) showed people stick with wellness tools that give positive feedback without visibly punishing setbacks. In Steepy, you never lose Beans or stars—every small step counts.',
    createdAt: CURATED_TIMESTAMP,
    updatedAt: CURATED_TIMESTAMP,
    readCount: 0,
  },
  {
    id: 'curated-micro-breaks',
    title: 'Micro-Breaks Restore Focus Without Guilt',
    category: 'calm',
    tags: ['focus', 'burnout', 'Albulescu 2022', 'Madigan 2020'],
    content:
      'Pushing through exhaustion hurts retention: Madigan & Curran (2020) analyzed 100,000+ students and confirmed burnout measurably lowers achievement. Meanwhile, Albulescu et al. (2022) showed short micro-breaks rapidly restore vigor and cut fatigue. Stepping away for a 4-minute shift or a 60-second breath is part of studying well.',
    createdAt: CURATED_TIMESTAMP,
    updatedAt: CURATED_TIMESTAMP,
    readCount: 0,
  },
  {
    id: 'curated-cozy-adherence',
    title: 'Why Cozy Play Helps Wellness Stick',
    category: 'sleep',
    tags: ['adherence', 'motivation', 'PMID 35612886'],
    content:
      'A systematic review of 99 health apps (PMID 35612886) found average adherence is only 56.0% because sterile trackers feel like another chore. Pairing study notes, breathing, and sleep check-ins with a warm café and hotel you personalize turns self-care into a ritual you actually look forward to.',
    createdAt: CURATED_TIMESTAMP,
    updatedAt: CURATED_TIMESTAMP,
    readCount: 0,
  },
] as const;

export const SAMPLE_STUDY_NOTES: readonly StudyNote[] = [
  {
    id: 'sample-note-dsa',
    title: 'Graphs, Computing History & Quick Math',
    category: 'study',
    tags: ['CS', 'Algorithms', 'Finals'],
    content:
      'BFS finds shortest paths in unweighted graphs in O(V + E).\nDijkstra handles non-negative edge weights with a min-heap in O((V + E) log V).\nBellman-Ford handles negative edges in O(VE) and detects negative cycles.\n1 + 1 = 2',
    qaCards: [
      {
        id: 'qa-ada-lovelace',
        format: 'identification',
        prompt: 'Who is the first programmer?',
        answer: 'Ada Lovelace',
      },
      {
        id: 'qa-one-plus-one',
        format: 'fill_blank',
        prompt: '1 + 1 = ?',
        answer: '2',
      },
      {
        id: 'qa-shortest-unweighted',
        format: 'multiple_choice',
        prompt: 'Which algorithm finds shortest paths in an unweighted graph in O(V + E)?',
        answer: 'BFS',
        choices: ['BFS', 'Bellman-Ford', 'Kruskal', 'QuickSort'],
      },
    ],
    createdAt: CURATED_TIMESTAMP,
    updatedAt: CURATED_TIMESTAMP,
    readCount: 0,
  },
  {
    id: 'sample-note-sleep-memory',
    title: 'Sleep Spindles & Memory Consolidation',
    category: 'sleep',
    tags: ['Psych', 'Sleep', 'Exam'],
    content:
      'Slow-wave sleep (N3) consolidates declarative facts and lecture concepts by replaying hippocampal traces to the neocortex.\nREM sleep strengthens creative synthesis and emotional regulation.\nSleeping 7–8 hours after reviewing beats an all-nighter for next-day recall.',
    qaCards: [
      {
        id: 'qa-n3-sleep',
        format: 'multiple_choice',
        prompt: 'Which sleep stage primarily consolidates declarative facts and lecture concepts?',
        answer: 'Slow-wave sleep (N3)',
        choices: [
          'Slow-wave sleep (N3)',
          'Stage N1 drowsiness',
          'Micro-naps under 3 min',
          'Caffeine-induced wakefulness',
        ],
      },
      {
        id: 'qa-rem-sleep',
        format: 'fill_blank',
        prompt: '_____ sleep strengthens creative synthesis and emotional regulation.',
        answer: 'REM',
      },
    ],
    createdAt: CURATED_TIMESTAMP,
    updatedAt: CURATED_TIMESTAMP,
    readCount: 0,
  },
  {
    id: 'sample-note-finals-plan',
    title: 'Finals Week Calm Pacing Checklist',
    category: 'calm',
    tags: ['Planning', 'Self-Care'],
    content:
      '1. Pick only 2 high-priority review topics per afternoon.\n2. Pause for a 60-second Cyclic Sigh whenever shoulders feel tense.\n3. Close textbooks by 10:30 PM and switch to herbal tea + Relax Mode.\n4. Done is better than perfect—protect tomorrow’s energy.',
    qaCards: [
      {
        id: 'qa-cyclic-sigh-sec',
        format: 'identification',
        prompt: 'How many seconds is a quick Cyclic Sigh breathing reset in our Finals pacing checklist?',
        answer: '60',
      },
    ],
    createdAt: CURATED_TIMESTAMP,
    updatedAt: CURATED_TIMESTAMP,
    readCount: 0,
  },
] as const;

function makePastDateKey(daysAgo: number): { dateKey: string; at: string } {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(8, 15, 0, 0);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return { dateKey: `${year}-${month}-${day}`, at: d.toISOString() };
}

/** 7-day sample Sleep Rhythm logs for Demo seeding & Sleep Rhythm strip previews */
export const SAMPLE_SLEEP_HISTORY: readonly SleepCheckIn[] = [
  { ...makePastDateKey(6), quality: 'okay', hoursBucket: '5-6h' },
  { ...makePastDateKey(5), quality: 'tired', hoursBucket: '<5h' },
  { ...makePastDateKey(4), quality: 'okay', hoursBucket: '5-6h' },
  { ...makePastDateKey(3), quality: 'rested', hoursBucket: '7-8h' },
  { ...makePastDateKey(2), quality: 'rested', hoursBucket: '7-8h' },
  { ...makePastDateKey(1), quality: 'okay', hoursBucket: '7-8h' },
  { ...makePastDateKey(0), quality: 'rested', hoursBucket: '8h+' },
] as const;
