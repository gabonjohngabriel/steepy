import type { BreathingSession, CalendarEvent, DailySleepHoursBucket, GratitudeNote, SleepCheckIn, SleepSettings } from '@/features/wellness/types';
import { DEFAULT_SLEEP_SETTINGS, generateFinalsWeekDemoSchedule } from '@/features/wellness/engine';
import type { PlacedGridDecor } from '@/features/decor/types';
import type { PdfStudyCard, StudyNote } from '@/features/study/types';
import type { QuizStat } from '@/features/study/engine';
import type { HotelState } from '@/features/hotel/types';
import { computeHotelStars, createInitialHotelState, migrateHotelState } from '@/features/hotel/engine';
import type { ClinicalLanguage, ClinicalVitalLog, MedicationLog } from '../../types';
import { addDays, toLocalDateKey } from './classifiers';

export interface JudgeDemoBundle {
  profile: { name: string };
  beans: number;
  clinicalLanguage: ClinicalLanguage;
  clinicalVitals: ClinicalVitalLog[];
  medicationLogs: MedicationLog[];
  sleepCheckIns: SleepCheckIn[];
  sleepSettings: SleepSettings;
  breathingSessions: BreathingSession[];
  gratitudeNotes: GratitudeNote[];
  calendarEvents: CalendarEvent[];
  pdfStudyCards: PdfStudyCard[];
  studyNotes: StudyNote[];
  quizStats: Record<string, QuizStat>;
  placedGridDecor: PlacedGridDecor[];
  hotel: HotelState;
}

export function buildJudgeDemoData(now: Date = new Date()): JudgeDemoBundle {
  const clinicalVitals: ClinicalVitalLog[] = [];
  const medicationLogs: MedicationLog[] = [];
  const sleepCheckIns: SleepCheckIn[] = [];

  // Gentle 7-day downward BP trend (~134/86 → ~124/80) & fasting glucose (~106 → ~94)
  const bpTrend: Array<{
    amSys: number;
    amDia: number;
    amPul: number;
    pmSys: number;
    pmDia: number;
    pmPul: number;
    fastingGlu: number;
    sleepQuality: SleepCheckIn['quality'];
    hoursBucket: DailySleepHoursBucket;
    vitDTaken: boolean;
    losartanTaken: boolean;
  }> = [
    { amSys: 135, amDia: 86, amPul: 76, pmSys: 133, pmDia: 85, pmPul: 74, fastingGlu: 106, sleepQuality: 'tired', hoursBucket: '5-6h', vitDTaken: true, losartanTaken: true },
    { amSys: 134, amDia: 85, amPul: 74, pmSys: 131, pmDia: 84, pmPul: 73, fastingGlu: 103, sleepQuality: 'tired', hoursBucket: '5-6h', vitDTaken: false, losartanTaken: true },
    { amSys: 131, amDia: 84, amPul: 72, pmSys: 129, pmDia: 82, pmPul: 72, fastingGlu: 101, sleepQuality: 'okay', hoursBucket: '5-6h', vitDTaken: true, losartanTaken: true },
    { amSys: 129, amDia: 83, amPul: 71, pmSys: 128, pmDia: 82, pmPul: 70, fastingGlu: 99, sleepQuality: 'okay', hoursBucket: '7-8h', vitDTaken: true, losartanTaken: true },
    { amSys: 128, amDia: 82, amPul: 70, pmSys: 126, pmDia: 81, pmPul: 69, fastingGlu: 97, sleepQuality: 'rested', hoursBucket: '7-8h', vitDTaken: true, losartanTaken: false },
    { amSys: 126, amDia: 81, amPul: 68, pmSys: 125, pmDia: 80, pmPul: 68, fastingGlu: 95, sleepQuality: 'rested', hoursBucket: '7-8h', vitDTaken: true, losartanTaken: true },
    { amSys: 124, amDia: 80, amPul: 67, pmSys: 123, pmDia: 79, pmPul: 67, fastingGlu: 94, sleepQuality: 'rested', hoursBucket: '7-8h', vitDTaken: true, losartanTaken: true },
  ];

  bpTrend.forEach((row, idx) => {
    const daysAgo = 6 - idx;
    const dayDate = addDays(now, -daysAgo);
    const dateKey = toLocalDateKey(dayDate);
    const amTime = new Date(
      dayDate.getFullYear(),
      dayDate.getMonth(),
      dayDate.getDate(),
      7,
      30,
      0,
      0
    ).toISOString();
    const pmTime = new Date(
      dayDate.getFullYear(),
      dayDate.getMonth(),
      dayDate.getDate(),
      20,
      15,
      0,
      0
    ).toISOString();

    clinicalVitals.push({
      id: `demo-vital-am-${dateKey}`,
      timestamp: amTime,
      dateKey,
      slot: 'am',
      systolic: row.amSys,
      diastolic: row.amDia,
      pulse: row.amPul,
      glucoseMgDl: row.fastingGlu,
      glucoseContext: 'fasting',
      ...(idx === 6 ? { weightKg: 64.5, heightCm: 168 } : {}),
      source: 'demo',
      note: idx === 0 ? 'Post-review coffee skipped; rested 5 min.' : undefined,
    });

    clinicalVitals.push({
      id: `demo-vital-pm-${dateKey}`,
      timestamp: pmTime,
      dateKey,
      slot: 'pm',
      systolic: row.pmSys,
      diastolic: row.pmDia,
      pulse: row.pmPul,
      source: 'demo',
    });

    medicationLogs.push({
      id: `demo-med-losartan-${dateKey}`,
      dateKey,
      name: 'Losartan',
      dose: '50 mg',
      scheduledTime: '08:00',
      taken: row.losartanTaken,
      withFood: false,
      safetyNote: 'Take at the same time each morning; never double-dose if missed.',
      ...(row.losartanTaken ? { takenAt: amTime } : {}),
    });

    medicationLogs.push({
      id: `demo-med-vitd-${dateKey}`,
      dateKey,
      name: 'Vitamin D3',
      dose: '1000 IU',
      scheduledTime: '08:00',
      taken: row.vitDTaken,
      withFood: true,
      safetyNote: 'Take with a meal for gentler stomach comfort and absorption.',
      ...(row.vitDTaken ? { takenAt: amTime } : {}),
    });

    sleepCheckIns.push({
      dateKey,
      quality: row.sleepQuality,
      hoursBucket: row.hoursBucket,
      at: amTime,
    });
  });

  const breathingSessions: BreathingSession[] = [
    {
      id: 'demo-breath-1',
      timestamp: addDays(now, -5).toISOString(),
      cyclesCompleted: 4,
      durationSec: 60,
    },
    {
      id: 'demo-breath-2',
      timestamp: addDays(now, -3).toISOString(),
      cyclesCompleted: 6,
      durationSec: 120,
    },
    {
      id: 'demo-breath-3',
      timestamp: addDays(now, -1).toISOString(),
      cyclesCompleted: 5,
      durationSec: 90,
    },
    {
      id: 'demo-breath-4',
      timestamp: now.toISOString(),
      cyclesCompleted: 4,
      durationSec: 60,
    },
  ];

  const gratitudeNotes: GratitudeNote[] = [
    {
      id: 'demo-note-grat-1',
      timestamp: addDays(now, -2).toISOString(),
      kind: 'gratitude',
      text: 'Warm salabat tea with Nanay before starting finals prep.',
    },
    {
      id: 'demo-note-worry-1',
      timestamp: addDays(now, -1).toISOString(),
      kind: 'worry',
      text: 'Capstone defense timing — broke slides into 3 calm sections.',
    },
    {
      id: 'demo-note-grat-2',
      timestamp: now.toISOString(),
      kind: 'gratitude',
      text: 'Finished morning BP check-in and kept bedtime curfew last night.',
    },
  ];

  const pdfStudyCards: PdfStudyCard[] = [
    {
      id: 'oop-card-encapsulation',
      term: 'Encapsulation',
      summary:
        'Bundles state and behavior inside a class while restricting direct access to internal fields through well-defined methods.',
      sourceTitle: 'OOP Foundations Handout',
      sourcePage: 1,
    },
    {
      id: 'oop-card-inheritance',
      term: 'Inheritance',
      summary:
        'Allows a subclass to reuse and extend attributes and methods from a parent class using an is-a relationship.',
      sourceTitle: 'OOP Foundations Handout',
      sourcePage: 2,
    },
    {
      id: 'oop-card-polymorphism',
      term: 'Polymorphism',
      summary:
        'Lets different concrete classes share a common interface so callers can invoke the same method with type-specific behavior.',
      sourceTitle: 'OOP Foundations Handout',
      sourcePage: 3,
    },
    {
      id: 'oop-card-abstraction',
      term: 'Abstraction',
      summary:
        'Exposes essential operations while hiding lower-level implementation details behind interfaces or abstract classes.',
      sourceTitle: 'OOP Foundations Handout',
      sourcePage: 4,
    },
    {
      id: 'oop-card-composition',
      term: 'Composition over Inheritance',
      summary:
        'Builds flexible behavior by combining focused helper objects (has-a) instead of deep, brittle class hierarchies.',
      sourceTitle: 'OOP Foundations Handout',
      sourcePage: 5,
    },
    {
      id: 'oop-card-srp',
      term: 'Single Responsibility Principle',
      summary:
        'Each class or module should have one cohesive responsibility and one clear reason to change.',
      sourceTitle: 'OOP Foundations Handout',
      sourcePage: 6,
    },
  ];

  const studyNotes: StudyNote[] = [
    {
      id: 'demo-study-oop',
      title: 'OOP Foundations — Core Pillars',
      content:
        'Encapsulation protects internal state. Inheritance models is-a reuse. Polymorphism enables interchangeable interfaces. Abstraction hides implementation complexity. Prefer composition (has-a) for flexible modules.',
      category: 'study',
      tags: ['oop', 'finals', 'cs'],
      createdAt: addDays(now, -3).toISOString(),
      updatedAt: addDays(now, -1).toISOString(),
      readCount: 3,
    },
    {
      id: 'demo-study-sleep',
      title: 'Wind-Down Checklist for BP & Rest',
      content:
        'Switch screens to warm mode 90 minutes before bed, brew decaf chamomile or salabat, and rest seated 5 minutes with feet flat before evening BP readings.',
      category: 'sleep',
      tags: ['sleep', 'bp', 'e-consulta'],
      createdAt: addDays(now, -4).toISOString(),
      updatedAt: addDays(now, -1).toISOString(),
      readCount: 2,
    },
  ];

  const quizStats: Record<string, QuizStat> = {
    'oop-q1': { box: 3, seen: 4, wrong: 0 },
    'oop-q2': { box: 2, seen: 3, wrong: 1 },
    'oop-q3': { box: 3, seen: 3, wrong: 0 },
    'oop-q4': { box: 2, seen: 2, wrong: 0 },
  };

  const placedGridDecor: PlacedGridDecor[] = [
    { id: 'demo-grid-lantern', decorId: 'lantern_post', col: 8, row: 0, rotation: 0 },
    { id: 'demo-grid-poinsettia', decorId: 'poinsettia', col: 7, row: 4, rotation: 0 },
    { id: 'demo-grid-tea-sign', decorId: 'tea_sign', col: 13, row: 0, rotation: 0 },
  ];

  const baseHotel = createInitialHotelState();
  const seededHotel: HotelState = migrateHotelState({
    ...baseHotel,
    unlockedFloors: 3,
    slotsPerFloor: 4,
    elevatorMaxFloor: 3,
    elevatorTier: 1,
    reputation: 640,
    certifiedStars: 2,
    hotelDay: 7,
    hiredStaff: ['concierge', 'housekeeper', 'bellhop'],
    staffPositions: [
      {
        id: 'concierge',
        instanceId: 'staff-receptionist-1',
        name: 'Mochi',
        role: 'receptionist',
        salaryPerCycle: 22,
        state: 'idle',
        floor: 1,
        x: 0.16,
        targetRoomId: null,
        targetLitterId: null,
      },
      {
        id: 'housekeeper',
        instanceId: 'staff-maid-1',
        name: 'Pippa',
        role: 'maid',
        salaryPerCycle: 16,
        state: 'walking',
        floor: 2,
        x: 0.42,
        targetRoomId: null,
        targetLitterId: null,
      },
      {
        id: 'bellhop',
        instanceId: 'staff-engineer-1',
        name: 'Bramble',
        role: 'engineer',
        salaryPerCycle: 20,
        state: 'idle',
        floor: 3,
        x: 0.35,
        targetRoomId: null,
        targetLitterId: null,
      },
    ],
    rooms: [
      {
        id: 'f2-s0',
        floor: 2,
        slotIndex: 0,
        type: 'rest_room',
        level: 2,
        needsFluff: false,
        occupantGuestId: 'demo-guest-1',
        quizBellActive: false,
        quizBellElapsedSec: 0,
        condition: 94,
        messLevel: 10,
        upkeepPerCycle: 4,
        totalEarned: 88,
        visitsCount: 6,
        statusLight: 'green',
      },
      {
        id: 'f2-s1',
        floor: 2,
        slotIndex: 1,
        type: 'laundry_room',
        level: 1,
        needsFluff: false,
        occupantGuestId: null,
        quizBellActive: false,
        quizBellElapsedSec: 0,
        condition: 88,
        messLevel: 15,
        upkeepPerCycle: 5,
        totalEarned: 42,
        visitsCount: 7,
        statusLight: 'green',
      },
      {
        id: 'f2-s2',
        floor: 2,
        slotIndex: 2,
        type: 'breathing_spa',
        level: 2,
        needsFluff: false,
        occupantGuestId: null,
        quizBellActive: false,
        quizBellElapsedSec: 0,
        condition: 96,
        messLevel: 0,
        upkeepPerCycle: 7,
        totalEarned: 76,
        visitsCount: 5,
        statusLight: 'green',
      },
      {
        id: 'f2-s3',
        floor: 2,
        slotIndex: 3,
        type: null,
        level: 1,
        needsFluff: false,
        occupantGuestId: null,
        quizBellActive: false,
        quizBellElapsedSec: 0,
        condition: 100,
        messLevel: 0,
        upkeepPerCycle: 0,
        totalEarned: 0,
        visitsCount: 0,
        statusLight: 'green',
      },
      {
        id: 'f3-s0',
        floor: 3,
        slotIndex: 0,
        type: 'study_lounge',
        level: 1,
        needsFluff: false,
        occupantGuestId: 'demo-guest-2',
        quizBellActive: true,
        quizBellElapsedSec: 6,
        condition: 91,
        messLevel: 8,
        upkeepPerCycle: 6,
        totalEarned: 58,
        visitsCount: 4,
        statusLight: 'green',
      },
      {
        id: 'f3-s1',
        floor: 3,
        slotIndex: 1,
        type: 'tea_lounge',
        level: 1,
        needsFluff: false,
        occupantGuestId: null,
        quizBellActive: false,
        quizBellElapsedSec: 0,
        condition: 86,
        messLevel: 12,
        upkeepPerCycle: 7,
        totalEarned: 64,
        visitsCount: 4,
        statusLight: 'green',
      },
      {
        id: 'f3-s2',
        floor: 3,
        slotIndex: 2,
        type: null,
        level: 1,
        needsFluff: false,
        occupantGuestId: null,
        quizBellActive: false,
        quizBellElapsedSec: 0,
        condition: 100,
        messLevel: 0,
        upkeepPerCycle: 0,
        totalEarned: 0,
        visitsCount: 0,
        statusLight: 'green',
      },
      {
        id: 'f3-s3',
        floor: 3,
        slotIndex: 3,
        type: null,
        level: 1,
        needsFluff: false,
        occupantGuestId: null,
        quizBellActive: false,
        quizBellElapsedSec: 0,
        condition: 100,
        messLevel: 0,
        upkeepPerCycle: 0,
        totalEarned: 0,
        visitsCount: 0,
        statusLight: 'green',
      },
    ],
    guests: [
      {
        id: 'demo-guest-1',
        visitorId: 'capybara',
        name: 'Kapi',
        targetRoomId: 'f2-s0',
        floor: 2,
        x: 0.25,
        phase: 'staying',
        stayElapsedSec: 22,
        stayDurationSec: 60,
        hasTriggeredBell: false,
      },
      {
        id: 'demo-guest-2',
        visitorId: 'tarsier',
        name: 'Bituin',
        targetRoomId: 'f3-s0',
        floor: 3,
        x: 0.24,
        phase: 'staying',
        stayElapsedSec: 18,
        stayDurationSec: 60,
        hasTriggeredBell: true,
      },
    ],
    reviews: [
      {
        id: 'demo-rev-1',
        visitorId: 'capybara',
        guestName: 'Kapi',
        rating: 3,
        sentiment: 'positive',
        quote: 'Spotless cedar pillows and warm chamomile floating up from the lobby!',
        category: 'cleanliness',
        day: 6,
        createdAtMs: now.getTime() - 3600_000,
      },
      {
        id: 'demo-rev-2',
        visitorId: 'tarsier',
        guestName: 'Bituin',
        rating: 3,
        sentiment: 'positive',
        quote: 'Quiet Study Lounge helped me finish my OOP review without stress.',
        category: 'comfort',
        day: 5,
        createdAtMs: now.getTime() - 7200_000,
      },
      {
        id: 'demo-rev-3',
        visitorId: 'hedgehog',
        guestName: 'Pip',
        rating: 3,
        sentiment: 'positive',
        quote: 'Checked in right away and rode the brass lift straight upstairs!',
        category: 'speed',
        day: 4,
        createdAtMs: now.getTime() - 10800_000,
      },
      {
        id: 'demo-rev-4',
        visitorId: 'fox',
        guestName: 'Clover',
        rating: 2,
        sentiment: 'mixed',
        quote: 'Lovely tea downstairs — would love an Observatory on the top floor someday.',
        category: 'cafe',
        day: 3,
        createdAtMs: now.getTime() - 14400_000,
      },
    ],
    financialHistory: [
      {
        cycleNumber: 1,
        dayLabel: 'Day 1',
        roomIncome: 42,
        serviceIncome: 12,
        cafeIncome: 38,
        staffSalaries: 22,
        roomUpkeep: 14,
        loanInterest: 0,
        netProfit: 56,
        reputation: 495,
        occupancyPct: 50,
      },
      {
        cycleNumber: 2,
        dayLabel: 'Day 2',
        roomIncome: 58,
        serviceIncome: 20,
        cafeIncome: 46,
        staffSalaries: 38,
        roomUpkeep: 19,
        loanInterest: 0,
        netProfit: 67,
        reputation: 520,
        occupancyPct: 60,
      },
      {
        cycleNumber: 3,
        dayLabel: 'Day 3',
        roomIncome: 66,
        serviceIncome: 24,
        cafeIncome: 52,
        staffSalaries: 38,
        roomUpkeep: 24,
        loanInterest: 0,
        netProfit: 80,
        reputation: 548,
        occupancyPct: 65,
      },
      {
        cycleNumber: 4,
        dayLabel: 'Day 4',
        roomIncome: 74,
        serviceIncome: 31,
        cafeIncome: 55,
        staffSalaries: 58,
        roomUpkeep: 29,
        loanInterest: 0,
        netProfit: 73,
        reputation: 575,
        occupancyPct: 72,
      },
      {
        cycleNumber: 5,
        dayLabel: 'Day 5',
        roomIncome: 82,
        serviceIncome: 36,
        cafeIncome: 64,
        staffSalaries: 58,
        roomUpkeep: 29,
        loanInterest: 0,
        netProfit: 95,
        reputation: 612,
        occupancyPct: 80,
      },
      {
        cycleNumber: 6,
        dayLabel: 'Day 6',
        roomIncome: 90,
        serviceIncome: 44,
        cafeIncome: 72,
        staffSalaries: 58,
        roomUpkeep: 29,
        loanInterest: 0,
        netProfit: 119,
        reputation: 640,
        occupancyPct: 85,
      },
    ],
    totalCheckouts: 14,
    totalHotelQuizzes: 4,
  });
  seededHotel.stars = computeHotelStars(seededHotel);

  return {
    profile: { name: 'Gab (Demo)' },
    beans: 240,
    clinicalLanguage: 'en',
    clinicalVitals,
    medicationLogs,
    sleepCheckIns,
    sleepSettings: { ...DEFAULT_SLEEP_SETTINGS, curfewEnabled: true },
    breathingSessions,
    gratitudeNotes,
    calendarEvents: generateFinalsWeekDemoSchedule(now),
    pdfStudyCards,
    studyNotes,
    quizStats,
    placedGridDecor,
    hotel: seededHotel,
  };
}

