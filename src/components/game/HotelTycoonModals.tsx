import { useEffect, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Award,
  BarChart3,
  CheckCircle2,
  Coins,
  Landmark,
  MessageSquareHeart,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  LOAN_INTEREST_RATE,
  getHotelRoomMeta,
  getHotelStaffRoleMeta,
  getLoanLimit,
  getNextCertificationStatus,
} from '../../lib/hotelEngine';
import type {
  HotelReviewCategory,
  HotelRoomStatusLight,
  HotelState,
} from '../../types/hotel';
import { BeanIcon, GuestPortraitSvg } from '@/shared/ui/icons';

const AC_SPRING = {
  type: 'spring',
  stiffness: 360,
  damping: 30,
  mass: 0.85,
} as const;

interface TycoonModalShellProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon: ReactNode;
  accentColor: string;
  maxWidthClass?: string;
  modalKey: string;
  children: ReactNode;
}

function TycoonModalShell({
  open,
  onClose,
  title,
  subtitle,
  icon,
  accentColor,
  maxWidthClass = 'max-w-xl',
  modalKey,
  children,
}: TycoonModalShellProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key={modalKey}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14, ease: 'easeOut' }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#3B291C]/45 p-3 backdrop-blur-[2px] sm:p-5"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={AC_SPRING}
            onClick={(e) => e.stopPropagation()}
            className={`ac-panel relative flex max-h-[88dvh] w-full flex-col overflow-hidden bg-[#FFFBF0] ${maxWidthClass}`}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-3 sm:px-6">
              <div className="flex min-w-0 items-center gap-3">
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border-[2.5px] border-[#4A3525] shadow-[0_3px_0_rgba(74,53,37,0.22)]"
                  style={{ backgroundColor: accentColor }}
                >
                  {icon}
                </div>
                <div className="min-w-0">
                  <h2 className="font-display truncate text-lg font-bold tracking-tight text-[#4A3525]">
                    {title}
                  </h2>
                  {subtitle && (
                    <p className="truncate text-xs font-semibold text-[#7D6452]">
                      {subtitle}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label={`Close ${title}`}
                className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-[#4A3525] bg-[#FFFDF7] text-[#4A3525] shadow-[0_2px_0_rgba(74,53,37,0.2)] hover:bg-[#FFF1B8]"
              >
                <X className="h-4 w-4" strokeWidth={2.6} />
              </button>
            </div>

            <div className="px-5 sm:px-6">
              <hr className="ac-dashed-divider" />
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6">
              {children}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ==========================================================================
   1. Hotel Certification Modal (1★–5★ Star Progression)
   ========================================================================== */

export interface HotelCertificationModalProps {
  open: boolean;
  onClose: () => void;
  hotel: HotelState;
  beans: number;
  onCertify: () => void;
}

export function HotelCertificationModal({
  open,
  onClose,
  hotel,
  beans,
  onCertify,
}: HotelCertificationModalProps) {
  const status = getNextCertificationStatus(hotel, beans);

  return (
    <TycoonModalShell
      open={open}
      onClose={onClose}
      modalKey="hotel-certification-modal"
      title="Hotel Star Certification"
      subtitle="Grow your woodland inn from 1★ to a Grand 5★ Woodland Charter."
      icon={<Award className="h-5 w-5 text-[#4A3525]" strokeWidth={2.4} />}
      accentColor="#FFF1B8"
      maxWidthClass="max-w-lg"
    >
      {/* 1★–5★ Banner */}
      <div className="ac-card flex flex-col items-center gap-2 bg-[#FFFDF7] p-4 text-center">
        <div className="flex items-center gap-1.5" aria-label={`Certified ${status.currentStars} of 5 stars`}>
          {[1, 2, 3, 4, 5].map((star) => (
            <span
              key={star}
              className={`text-2xl leading-none drop-shadow-[0_1.5px_0_rgba(74,53,37,0.3)] ${
                star <= status.currentStars ? 'text-[#F6C453]' : 'text-[#4A3525]/18'
              }`}
              aria-hidden="true"
            >
              ★
            </span>
          ))}
        </div>
        <div className="font-display text-sm font-bold text-[#4A3525]">
          {status.nextStars
            ? `Currently ${status.currentStars}★ Certified → Next Goal: ${status.nextStars}★`
            : 'Maximum 5★ Woodland Charter Achieved!'}
        </div>

        {/* Overall Progress Bar */}
        <div className="mt-1 h-2.5 w-full max-w-xs overflow-hidden rounded-full border-2 border-[#4A3525] bg-[#EDE2CE]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#6FB07B] to-[#F6C453] transition-all duration-300"
            style={{ width: `${status.overallPct}%` }}
          />
        </div>
        <span className="text-[11px] font-black text-[#7D6452] tabular-nums">
          {status.overallPct}% ready
        </span>
      </div>

      {/* Requirements Checklist */}
      {status.nextStars && (
        <div className="mt-4 space-y-2.5">
          <div className="text-[11px] font-black tracking-wide text-[#7D6452] uppercase">
            Requirements for {status.nextStars}★ Certification
          </div>

          {status.requirements.map((req) => {
            const pct =
              req.target > 0
                ? Math.min(100, Math.round((req.current / req.target) * 100))
                : 100;
            return (
              <div
                key={req.id}
                className={`rounded-2xl border-2 p-3 ${
                  req.met
                    ? 'border-[#4E8B5A] bg-[#EAF6EC]'
                    : 'border-[#4A3525]/35 bg-[#FFFDF7]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-[#4A3525]">
                  <span className="flex items-center gap-1.5">
                    {req.met ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#3B8249]" />
                    ) : (
                      <span className="inline-block h-4 w-4 shrink-0 rounded-full border-2 border-[#4A3525]/35 bg-[#FFFBF0]" />
                    )}
                    <span>{req.label}</span>
                  </span>
                  <span className="tabular-nums">{req.displayValue}</span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full border border-[#4A3525]/35 bg-[#EDE2CE]">
                  <div
                    className={`h-full transition-all duration-300 ${
                      req.met ? 'bg-[#6FB07B]' : 'bg-[#F6C453]'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}

          {/* Unlocks preview */}
          <div className="rounded-2xl border-2 border-dashed border-[#4A3525]/35 bg-[#FFF7DC] px-3.5 py-2.5 text-xs font-bold text-[#5E4738]">
            <span className="font-black text-[#4A3525]">Unlocks: </span>
            {status.unlocksLabel}
          </div>

          <button
            type="button"
            disabled={!status.canCertify}
            onClick={onCertify}
            className="ac-pill-btn mt-1 flex w-full cursor-pointer items-center justify-center gap-2 bg-[#F6C453] py-2.5 text-sm font-extrabold text-[#4A3525] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Award className="h-4 w-4" />
            <span>
              {status.canCertify
                ? `Certify Now! (${status.nextStars}★)`
                : 'Complete Requirements to Certify'}
            </span>
          </button>
        </div>
      )}
    </TycoonModalShell>
  );
}

/* ==========================================================================
   2. Hotel Stats & Ledger Modal (4 Tabs: Budget, Rooms, Staff, Graph)
   ========================================================================== */

type StatsTabId = 'budget' | 'rooms' | 'staff' | 'graph';

const STATUS_LIGHT_BADGE: Record<
  HotelRoomStatusLight,
  { dot: string; label: string; cls: string }
> = {
  green: {
    dot: 'bg-[#4CAF6E]',
    label: 'Ready',
    cls: 'bg-[#EAF6EC] text-[#245130] border-[#6FB07B]',
  },
  yellow: {
    dot: 'bg-[#F6C453]',
    label: 'Needs Care',
    cls: 'bg-[#FFF5CC] text-[#7D4F12] border-[#E5B84B]',
  },
  red: {
    dot: 'bg-[#D9534F]',
    label: 'Urgent',
    cls: 'bg-[#FCE4E4] text-[#8E2A2A] border-[#D9534F]',
  },
};

export interface HotelStatsModalProps {
  open: boolean;
  onClose: () => void;
  hotel: HotelState;
  onFireStaff: (instanceId: string) => void;
}

export function HotelStatsModal({
  open,
  onClose,
  hotel,
  onFireStaff,
}: HotelStatsModalProps) {
  const [tab, setTab] = useState<StatsTabId>('budget');

  const builtRooms = hotel.rooms.filter(
    (r) => r.type !== null && r.type !== 'lobby'
  );
  const ledger = hotel.currentCycleLedger;
  const projectedSalaries = hotel.staffPositions.reduce(
    (sum, s) => sum + s.salaryPerCycle,
    0
  );
  const projectedUpkeep = builtRooms.reduce(
    (sum, r) => sum + r.upkeepPerCycle,
    0
  );
  const projectedInterest = Math.round(
    hotel.loanBalance * hotel.loanInterestRate
  );
  const totalIncome =
    ledger.roomIncome + ledger.serviceIncome + ledger.cafeIncome;
  const totalExpenses =
    projectedSalaries + projectedUpkeep + projectedInterest;
  const netProfit = totalIncome - totalExpenses;

  const tabs: readonly { id: StatsTabId; label: string }[] = [
    { id: 'budget', label: 'Budget' },
    { id: 'rooms', label: `Rooms (${builtRooms.length})` },
    { id: 'staff', label: `Staff (${hotel.staffPositions.length})` },
    { id: 'graph', label: 'Graph' },
  ];

  const chartData =
    hotel.financialHistory.length > 0
      ? hotel.financialHistory
      : [
          {
            cycleNumber: hotel.hotelDay,
            dayLabel: `Day ${hotel.hotelDay}`,
            netProfit,
            reputation: Math.round(hotel.reputation),
            occupancyPct: builtRooms.length
              ? Math.round(
                  (builtRooms.filter((r) => r.occupantGuestId).length /
                    builtRooms.length) *
                    100
                )
              : 0,
          },
        ];

  return (
    <TycoonModalShell
      open={open}
      onClose={onClose}
      modalKey="hotel-stats-modal"
      title="Hotel Operations & Stats"
      subtitle={`Day ${hotel.hotelDay} cycle ledger, room health, active staff & historical trends.`}
      icon={<BarChart3 className="h-5 w-5 text-[#4A3525]" strokeWidth={2.4} />}
      accentColor="#DCE7FF"
      maxWidthClass="max-w-2xl"
    >
      {/* Tabs */}
      <div className="mb-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Hotel stats tabs">
        {tabs.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={`ac-pill-btn cursor-pointer px-3.5 py-1.5 text-xs font-extrabold ${
                active
                  ? 'bg-[#4A3525] text-[#FFFBF0]'
                  : 'bg-[#FFFDF7] text-[#4A3525] hover:bg-[#FFF1B8]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Budget */}
      {tab === 'budget' && (
        <div className="space-y-3">
          <div className="ac-card divide-y divide-dashed divide-[#4A3525]/25 bg-[#FFFDF7] p-4 text-sm font-bold text-[#4A3525]">
            <div className="flex items-center justify-between py-1.5">
              <span>+ Room Stay Income</span>
              <span className="font-black text-[#245130] tabular-nums">
                +{ledger.roomIncome}
              </span>
            </div>
            <div className="flex items-center justify-between py-1.5">
              <span>+ Amenity &amp; Service Income</span>
              <span className="font-black text-[#245130] tabular-nums">
                +{ledger.serviceIncome}
              </span>
            </div>
            <div className="flex items-center justify-between py-1.5">
              <span>+ Overcooked! Café Synergy</span>
              <span className="font-black text-[#245130] tabular-nums">
                +{ledger.cafeIncome}
              </span>
            </div>
            <div className="flex items-center justify-between py-1.5">
              <span>- Staff Salaries ({hotel.staffPositions.length})</span>
              <span className="font-black text-[#A63D2F] tabular-nums">
                -{projectedSalaries}
              </span>
            </div>
            <div className="flex items-center justify-between py-1.5">
              <span>- Room Upkeep ({builtRooms.length} rooms)</span>
              <span className="font-black text-[#A63D2F] tabular-nums">
                -{projectedUpkeep}
              </span>
            </div>
            <div className="flex items-center justify-between py-1.5">
              <span>
                - Loan Interest ({Math.round(hotel.loanInterestRate * 100)}%)
              </span>
              <span className="font-black text-[#A63D2F] tabular-nums">
                -{projectedInterest}
              </span>
            </div>
            <div className="flex items-center justify-between pt-3 text-base">
              <span className="font-display font-bold">= Projected Net Profit</span>
              <span
                className={`inline-flex items-center gap-1 rounded-full border-2 border-[#4A3525] px-3 py-0.5 font-black tabular-nums ${
                  netProfit >= 0
                    ? 'bg-[#DFF2E3] text-[#245130]'
                    : 'bg-[#FBE4D8] text-[#8E3245]'
                }`}
              >
                <BeanIcon size={14} />
                {netProfit >= 0 ? `+${netProfit}` : netProfit}
              </span>
            </div>
          </div>

          <p className="text-center text-[11px] font-semibold text-[#7D6452]">
            Cozy guardrail: expenses never push Beans below 0 or erase rooms.
          </p>
        </div>
      )}

      {/* Tab 2: Rooms */}
      {tab === 'rooms' && (
        <div className="overflow-x-auto rounded-2xl border-2 border-[#4A3525]/35 bg-[#FFFDF7]">
          {builtRooms.length === 0 ? (
            <p className="p-6 text-center text-xs font-bold text-[#7D6452]">
              No rooms built yet — switch to Build mode to add your first suite!
            </p>
          ) : (
            <table className="w-full min-w-[520px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b-2 border-[#4A3525]/25 bg-[#F7EFE0] text-[10px] font-black tracking-wide text-[#7D6452] uppercase">
                  <th className="px-3 py-2">Floor</th>
                  <th className="px-3 py-2">Room</th>
                  <th className="px-3 py-2">Lv</th>
                  <th className="px-3 py-2">Cond.</th>
                  <th className="px-3 py-2">Clean</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2 text-right">Visits</th>
                  <th className="px-3 py-2 text-right">Earned</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#4A3525]/15 font-bold text-[#4A3525]">
                {builtRooms.map((room) => {
                  const meta = getHotelRoomMeta(room.type);
                  const cleanPct = Math.max(0, Math.round(100 - room.messLevel));
                  const statusInfo = STATUS_LIGHT_BADGE[room.statusLight];
                  return (
                    <tr key={room.id} className="hover:bg-[#FFF7DC]/60">
                      <td className="px-3 py-2 tabular-nums">F{room.floor}</td>
                      <td className="px-3 py-2">
                        <span className="inline-flex items-center gap-1.5">
                          <span aria-hidden="true">{meta?.emoji ?? '🛏️'}</span>
                          <span>{meta?.name ?? room.type}</span>
                        </span>
                      </td>
                      <td className="px-3 py-2 tabular-nums">Lv.{room.level}</td>
                      <td className="px-3 py-2 tabular-nums">
                        {Math.round(room.condition)}%
                      </td>
                      <td className="px-3 py-2 tabular-nums">{cleanPct}%</td>
                      <td className="px-3 py-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-black ${statusInfo.cls}`}
                        >
                          <span
                            className={`h-2 w-2 rounded-full ${statusInfo.dot}`}
                          />
                          {statusInfo.label}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {room.visitsCount}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {room.totalEarned}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Tab 3: Staff */}
      {tab === 'staff' && (
        <div className="space-y-2.5">
          {hotel.staffPositions.length === 0 ? (
            <div className="ac-card bg-[#FFFDF7] p-6 text-center text-xs font-bold text-[#7D6452]">
              No active staff hired — open the Staff drawer to recruit Receptionists, Maids, or Engineers.
            </div>
          ) : (
            hotel.staffPositions.map((member) => {
              const roleMeta = getHotelStaffRoleMeta(member.role);
              return (
                <div
                  key={member.instanceId}
                  className="ac-card flex items-center justify-between gap-3 bg-[#FFFDF7] p-3"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-10 w-10 items-center justify-center rounded-2xl border-2 border-[#4A3525] bg-[#FFF1B8] text-lg">
                      {roleMeta.emoji}
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 text-sm font-extrabold text-[#4A3525]">
                        <span>{member.name}</span>
                        <span className="rounded-full border border-[#4A3525]/35 bg-[#F7EFE0] px-2 py-0.5 text-[10px] font-black capitalize">
                          {member.role}
                        </span>
                      </div>
                      <div className="text-[11px] font-semibold text-[#7D6452]">
                        Floor {Math.round(member.floor)} ·{' '}
                        <span className="capitalize">
                          {member.state.replace('_', ' ')}
                        </span>{' '}
                        · {member.salaryPerCycle} Beans/cycle
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onFireStaff(member.instanceId)}
                    className="ac-pill-btn inline-flex cursor-pointer items-center gap-1 bg-[#FCE4E4] px-3 py-1.5 text-xs font-extrabold text-[#8E2A2A] hover:bg-[#F7CCCC]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Fire</span>
                  </button>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Tab 4: Interactive Recharts Graph */}
      {tab === 'graph' && (
        <div className="ac-card bg-[#FFFDF7] p-3">
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="font-display text-xs font-bold text-[#4A3525]">
              Profit, Reputation &amp; Occupancy Trend
            </span>
            <span className="text-[10px] font-extrabold text-[#7D6452]">
              {chartData.length} recorded cycle{chartData.length === 1 ? '' : 's'}
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={chartData}
                margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E6DAC4" />
                <XAxis
                  dataKey="dayLabel"
                  tick={{ fill: '#7D6452', fontSize: 11, fontWeight: 700 }}
                />
                <YAxis
                  yAxisId="left"
                  tick={{ fill: '#4A3525', fontSize: 11, fontWeight: 700 }}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  domain={[0, 1000]}
                  tick={{ fill: '#5B6FA8', fontSize: 11, fontWeight: 700 }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFBF0',
                    border: '2px solid #4A3525',
                    borderRadius: 14,
                    fontSize: 12,
                    fontWeight: 700,
                    color: '#4A3525',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11, fontWeight: 700 }} />
                <Bar
                  yAxisId="left"
                  dataKey="netProfit"
                  name="Net Profit (Beans)"
                  fill="#6FB07B"
                  radius={[6, 6, 0, 0]}
                />
                <Area
                  yAxisId="left"
                  type="monotone"
                  dataKey="occupancyPct"
                  name="Occupancy %"
                  fill="#F6C453"
                  fillOpacity={0.28}
                  stroke="#E39D1E"
                  strokeWidth={2}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="reputation"
                  name="Reputation"
                  stroke="#5B6FA8"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: '#5B6FA8' }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </TycoonModalShell>
  );
}

/* ==========================================================================
   3. Guest Reviews Modal
   ========================================================================== */

const REVIEW_CATEGORY_STYLE: Record<HotelReviewCategory, string> = {
  cleanliness: 'bg-[#E3F2FD] text-[#2B5876]',
  speed: 'bg-[#FFF1B8] text-[#7D4F12]',
  comfort: 'bg-[#EAF6EC] text-[#245130]',
  cafe: 'bg-[#FBE4D8] text-[#8E3A1E]',
  value: 'bg-[#EFE7FA] text-[#4E3875]',
};

export interface GuestReviewsModalProps {
  open: boolean;
  onClose: () => void;
  hotel: HotelState;
}

export function GuestReviewsModal({
  open,
  onClose,
  hotel,
}: GuestReviewsModalProps) {
  const reviews = [...hotel.reviews].reverse();

  return (
    <TycoonModalShell
      open={open}
      onClose={onClose}
      modalKey="guest-reviews-modal"
      title="Woodland Guest Reviews"
      subtitle={`${reviews.length} recent guest note${reviews.length === 1 ? '' : 's'} shaping your Reputation (${Math.round(hotel.reputation)}/1000).`}
      icon={
        <MessageSquareHeart className="h-5 w-5 text-[#4A3525]" strokeWidth={2.4} />
      }
      accentColor="#FBE4D8"
      maxWidthClass="max-w-lg"
    >
      {reviews.length === 0 ? (
        <div className="ac-card bg-[#FFFDF7] p-6 text-center text-xs font-bold text-[#7D6452]">
          No guest reviews yet! As woodland visitors check out upstairs, their thumbs-up and gentle tips appear here.
        </div>
      ) : (
        <div className="space-y-2.5">
          {reviews.map((rev) => {
            const isPositive = rev.sentiment === 'positive';
            const isNegative = rev.sentiment === 'negative';
            return (
              <div
                key={rev.id}
                className="ac-card flex items-start gap-3 bg-[#FFFDF7] p-3"
              >
                <GuestPortraitSvg
                  visitorId={rev.visitorId}
                  size={38}
                  className="shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5">
                      <span className="font-display text-sm font-bold text-[#4A3525]">
                        {rev.guestName}
                      </span>
                      <span
                        className={`rounded-full border border-[#4A3525]/25 px-2 py-0.5 text-[9.5px] font-black capitalize ${REVIEW_CATEGORY_STYLE[rev.category]}`}
                      >
                        {rev.category}
                      </span>
                    </div>

                    <span className="text-[10px] font-extrabold text-[#7D6452]">
                      Day {rev.day}
                    </span>
                  </div>

                  {/* 1–3 green thumbs / amber tips */}
                  <div className="mt-1 flex items-center gap-1">
                    {isNegative ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#D47452] bg-[#FBE4D8] px-2 py-0.5 text-[10px] font-black text-[#8E3A1E]">
                        <ThumbsDown className="h-3 w-3" /> Tip
                      </span>
                    ) : (
                      Array.from({ length: rev.rating }).map((_, idx) => (
                        <ThumbsUp
                          key={idx}
                          className={`h-3.5 w-3.5 ${
                            isPositive ? 'text-[#3B8249]' : 'text-[#C88A1E]'
                          }`}
                          fill="currentColor"
                        />
                      ))
                    )}
                  </div>

                  <p className="mt-1.5 text-xs leading-snug font-semibold text-[#5E4738]">
                    &ldquo;{rev.quote}&rdquo;
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </TycoonModalShell>
  );
}

/* ==========================================================================
   4. Hotel Credit / Loan Modal
   ========================================================================== */

export interface HotelLoanModalProps {
  open: boolean;
  onClose: () => void;
  hotel: HotelState;
  beans: number;
  onBorrow: (amount: number) => void;
  onRepay: (amount: number) => void;
}

export function HotelLoanModal({
  open,
  onClose,
  hotel,
  beans,
  onBorrow,
  onRepay,
}: HotelLoanModalProps) {
  const limit = getLoanLimit(hotel.certifiedStars);
  const headroom = Math.max(0, limit - hotel.loanBalance);
  const interestPerCycle = Math.round(
    hotel.loanBalance * (hotel.loanInterestRate ?? LOAN_INTEREST_RATE)
  );
  const interestPct = Math.round(
    (hotel.loanInterestRate ?? LOAN_INTEREST_RATE) * 100
  );

  return (
    <TycoonModalShell
      open={open}
      onClose={onClose}
      modalKey="hotel-loan-modal"
      title="Acorn Credit & Loans"
      subtitle="Low-stress expansion credit to build wings, elevators, or amenities early."
      icon={<Landmark className="h-5 w-5 text-[#245130]" strokeWidth={2.4} />}
      accentColor="#DFF2E3"
      maxWidthClass="max-w-md"
    >
      <div className="ac-card space-y-2 bg-[#FFFDF7] p-4 text-xs font-bold text-[#4A3525]">
        <div className="flex items-center justify-between">
          <span className="text-[#7D6452]">Current Balance</span>
          <span className="inline-flex items-center gap-1 font-display text-base font-bold text-[#4A3525] tabular-nums">
            <BeanIcon size={15} />
            {hotel.loanBalance.toLocaleString()}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[#7D6452]">Credit Limit ({hotel.certifiedStars}★)</span>
          <span className="tabular-nums">{limit.toLocaleString()} Beans</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[#7D6452]">Available to Borrow</span>
          <span className="text-[#245130] tabular-nums">
            {headroom.toLocaleString()} Beans
          </span>
        </div>
        <div className="flex items-center justify-between border-t border-dashed border-[#4A3525]/25 pt-2">
          <span className="text-[#7D6452]">Interest Rate</span>
          <span className="text-[#9C5623] tabular-nums">
            {interestPct}% / cycle ({interestPerCycle} Beans next cycle)
          </span>
        </div>
      </div>

      {/* Borrow Actions */}
      <div className="mt-4 space-y-2">
        <div className="flex items-center gap-1.5 text-[11px] font-black tracking-wide text-[#7D6452] uppercase">
          <Coins className="h-3.5 w-3.5 text-[#3B8249]" /> Borrow Beans
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={headroom < 100}
            onClick={() => onBorrow(100)}
            className="ac-pill-btn cursor-pointer bg-[#6FB07B] py-2 text-xs font-extrabold text-[#FFFBF0] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Borrow +100
          </button>
          <button
            type="button"
            disabled={headroom < 250}
            onClick={() => onBorrow(250)}
            className="ac-pill-btn cursor-pointer bg-[#4E9A5F] py-2 text-xs font-extrabold text-[#FFFBF0] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Borrow +250
          </button>
        </div>
      </div>

      {/* Repay Actions */}
      <div className="mt-4 space-y-2">
        <div className="flex items-center gap-1.5 text-[11px] font-black tracking-wide text-[#7D6452] uppercase">
          <Users className="h-3.5 w-3.5 text-[#5B6FA8]" /> Repay Balance
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={hotel.loanBalance <= 0 || beans <= 0}
            onClick={() => onRepay(100)}
            className="ac-pill-btn cursor-pointer bg-[#FFF1B8] py-2 text-xs font-extrabold text-[#4A3525] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Repay 100
          </button>
          <button
            type="button"
            disabled={hotel.loanBalance <= 0 || beans <= 0}
            onClick={() => onRepay(hotel.loanBalance)}
            className="ac-pill-btn cursor-pointer bg-[#DCE7FF] py-2 text-xs font-extrabold text-[#2D3F6B] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Repay All
          </button>
        </div>
      </div>

      {/* Cozy guardrail note */}
      <div className="mt-4 flex items-start gap-2 rounded-2xl border-2 border-dashed border-[#6FB07B] bg-[#EAF6EC] px-3 py-2.5 text-[11px] font-bold text-[#245130]">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#3B8249]" />
        <span>
          Cozy Guardrail: borrowing never bankrupts you, crashes your café, or deletes your saved rooms. Your Beans simply stay at 0 or above.
        </span>
      </div>
    </TycoonModalShell>
  );
}
