import { useState } from 'react';
import { BarChart3, Trash2 } from 'lucide-react';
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
import { getHotelRoomMeta, getHotelStaffRoleMeta } from '../../engine';
import type { HotelRoomStatusLight, HotelState } from '../../types';
import { BeanIcon } from '@/shared/ui/icons';
import { TycoonModalShell } from './TycoonModalShell';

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
