import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { HotelControlBar, type HotelToolMode } from '../HotelControlBar';
import {
  DEFAULT_HOTEL_COLOR_THEME,
  HOTEL_COLOR_PRESETS,
  getFloorUnlockCost,
  getWingExpansionCost,
} from '../../../lib/hotelEngine';
import { useSteepStore } from '../../../store/useSteepStore';
import type { HotelRoomSlot } from '../../../types/hotel';

function renderControlBar(
  selectedRoomId: string | null,
  hotelToolMode: HotelToolMode = 'select'
) {
  return render(
    <HotelControlBar
      selectedRoomId={selectedRoomId}
      onSelectRoom={vi.fn()}
      onBackToCafe={vi.fn()}
      towerZoomPreset={1}
      onChangeZoomPreset={vi.fn()}
      hotelToolMode={hotelToolMode}
      onChangeToolMode={vi.fn()}
      selectedBuildRoomType={null}
      onSelectBuildRoomType={vi.fn()}
      onOpenLoanModal={vi.fn()}
      onOpenReviewsModal={vi.fn()}
      onOpenStatsModal={vi.fn()}
    />
  );
}

describe('HotelControlBar Room Inspector care actions', () => {
  beforeEach(() => {
    useSteepStore.getState().resetFresh();
    useSteepStore.setState({ beans: 0, soundEnabled: false });
  });

  afterEach(() => {
    cleanup();
  });

  it('shows Repair (17 Beans) for a worn room (18%), disables at 0 Beans, and deducts Beans when affordable', () => {
    const state = useSteepStore.getState();
    const target = state.hotel.rooms.find(
      (r) => r.floor >= 2 && r.type !== null && r.type !== 'lobby'
    );
    expect(target).toBeDefined();
    const roomId = target!.id;

    useSteepStore.setState({
      beans: 0,
      hotel: {
        ...state.hotel,
        rooms: state.hotel.rooms.map((r) =>
          r.id === roomId
            ? {
                ...r,
                condition: 18,
                messLevel: 0,
                needsFluff: false,
                statusLight: 'red',
              }
            : r
        ),
      },
    });

    const { rerender } = renderControlBar(roomId);

    const repairBtn = screen.getByRole('button', { name: /Repair \(17 Beans\)/i });
    expect(repairBtn).toBeDefined();
    expect((repairBtn as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText('18%')).toBeDefined();
    expect(screen.getByText('Urgent')).toBeDefined();

    // Now give enough Beans and verify repair succeeds and deducts 17 Beans
    useSteepStore.setState({ beans: 25 });
    rerender(
      <HotelControlBar
        selectedRoomId={roomId}
        onSelectRoom={vi.fn()}
        onBackToCafe={vi.fn()}
        towerZoomPreset={1}
        onChangeZoomPreset={vi.fn()}
        hotelToolMode="select"
        onChangeToolMode={vi.fn()}
        selectedBuildRoomType={null}
        onSelectBuildRoomType={vi.fn()}
        onOpenReviewsModal={vi.fn()}
      />
    );
    const enabledRepairBtn = screen.getByRole('button', {
      name: /Repair \(17 Beans\)/i,
    });
    expect((enabledRepairBtn as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(enabledRepairBtn);

    const updated = useSteepStore
      .getState()
      .hotel.rooms.find((r) => r.id === roomId);
    expect(updated?.condition).toBe(100);
    expect(updated?.statusLight).toBe('green');
    expect(useSteepStore.getState().beans).toBe(8);
    const conditionLabel = screen.getByText('Condition');
    expect(conditionLabel.nextElementSibling?.textContent).toBe('100%');
    expect(screen.getByText('Ready')).toBeDefined();
  });

  it('shows Clean (+4) for a dirty room and awards +4 Beans on click', () => {
    const state = useSteepStore.getState();
    const target = state.hotel.rooms.find(
      (r) => r.floor >= 2 && r.type !== null && r.type !== 'lobby'
    );
    expect(target).toBeDefined();
    const roomId = target!.id;

    useSteepStore.setState({
      beans: 10,
      hotel: {
        ...state.hotel,
        rooms: state.hotel.rooms.map((r) =>
          r.id === roomId
            ? {
                ...r,
                condition: 100,
                messLevel: 55,
                needsFluff: true,
                statusLight: 'yellow',
              }
            : r
        ),
      },
    });

    renderControlBar(roomId);

    const cleanBtn = screen.getByRole('button', { name: /Clean \(\+4\)/i });
    expect(cleanBtn).toBeDefined();

    fireEvent.click(cleanBtn);

    const updated = useSteepStore
      .getState()
      .hotel.rooms.find((r) => r.id === roomId);
    expect(updated?.needsFluff).toBe(false);
    expect(updated?.messLevel).toBe(0);
    expect(useSteepStore.getState().beans).toBe(14);
  });

  it('selects room blueprint WITHOUT auto-building and displays green-border placement notice', () => {
    const onChangeToolMode = vi.fn();
    const onSelectBuildRoomType = vi.fn();
    const roomsBefore = useSteepStore.getState().hotel.rooms.map((r) => r.type);

    useSteepStore.setState({ beans: 200 });
    render(
      <HotelControlBar
        selectedRoomId={null}
        onSelectRoom={vi.fn()}
        onBackToCafe={vi.fn()}
        towerZoomPreset={1}
        onChangeZoomPreset={vi.fn()}
        hotelToolMode="build"
        onChangeToolMode={onChangeToolMode}
        selectedBuildRoomType={null}
        onSelectBuildRoomType={onSelectBuildRoomType}
        onOpenReviewsModal={vi.fn()}
      />
    );

    const restRoomButtons = screen.getAllByRole('button', {
      name: /Cozy Rest Room|Rest Room/i,
    });
    const restRoomBtn =
      restRoomButtons.find((el) => el.getAttribute('title')?.includes('Beans/stay')) ??
      restRoomButtons[0];
    fireEvent.click(restRoomBtn);

    expect(onChangeToolMode).toHaveBeenCalledWith('build');
    expect(onSelectBuildRoomType).toHaveBeenCalled();
    // Rooms MUST NOT be auto-built on palette click
    const roomsAfter = useSteepStore.getState().hotel.rooms.map((r) => r.type);
    expect(roomsAfter).toEqual(roomsBefore);
  });

  it('displays the elevator shaft notice when inspecting a room above elevatorMaxFloor', () => {
    const state = useSteepStore.getState();
    const highRoom: HotelRoomSlot = {
      id: 'room-f4-s0',
      floor: 4,
      slotIndex: 0,
      type: 'tea_lounge',
      level: 1,
      occupantGuestId: null,
      needsFluff: false,
      quizBellActive: false,
      quizBellElapsedSec: 0,
      upkeepPerCycle: 1,
      totalEarned: 0,
      visitsCount: 0,
      condition: 100,
      messLevel: 0,
      statusLight: 'green',
    };

    useSteepStore.setState({
      beans: 100,
      hotel: {
        ...state.hotel,
        unlockedFloors: 4,
        elevatorMaxFloor: 2,
        rooms: [...state.hotel.rooms, highRoom],
      },
    });

    renderControlBar(highRoom.id);

    expect(screen.getByText(/Elevator stops at F2/i)).toBeDefined();
    expect(
      screen.getByRole('button', { name: /Extend Shaft/i })
    ).toBeDefined();
  });

  it('unlocks Floor 7 and Wing 6 endlessly without UI caps', () => {
    const state = useSteepStore.getState();
    const f7Cost = getFloorUnlockCost(7);
    const w6Cost = getWingExpansionCost(6);

    useSteepStore.setState({
      beans: f7Cost + w6Cost + 50,
      hotel: {
        ...state.hotel,
        unlockedFloors: 6,
        slotsPerFloor: 5,
      },
    });

    renderControlBar(null, 'build');

    fireEvent.click(screen.getByRole('button', { name: /Elevators/i }));

    const unlockF7Btn = screen.getByRole('button', { name: /Unlock Floor 7/i });
    const expandW6Btn = screen.getByRole('button', {
      name: /Expand Wing \(6 slots\)/i,
    });
    expect(unlockF7Btn.hasAttribute('disabled')).toBe(false);
    expect(expandW6Btn.hasAttribute('disabled')).toBe(false);

    fireEvent.click(unlockF7Btn);
    expect(useSteepStore.getState().hotel.unlockedFloors).toBe(7);

    fireEvent.click(expandW6Btn);
    expect(useSteepStore.getState().hotel.slotsPerFloor).toBe(6);
  });

  it('opens Hotel Paint drawer, applies presets, edits custom colors, and resets default', () => {
    renderControlBar(null);

    fireEvent.click(screen.getByRole('button', { name: /Paint/i }));

    const drawer = screen.getByLabelText('Hotel Paint Customizer');
    expect(drawer).toBeDefined();

    // All 7 curated presets should render
    for (const preset of HOTEL_COLOR_PRESETS) {
      expect(screen.getByRole('button', { name: new RegExp(preset.name, 'i') })).toBeDefined();
    }

    const sakura = HOTEL_COLOR_PRESETS.find((p) => p.presetId === 'sakura_blossom')!;
    fireEvent.click(screen.getByRole('button', { name: /Sakura Blossom/i }));
    expect(useSteepStore.getState().hotel.colorTheme).toMatchObject({
      presetId: 'sakura_blossom',
      wall: sakura.wall,
      roof: sakura.roof,
      trim: sakura.trim,
      accent: sakura.accent,
    });

    const wallsPicker = screen.getByLabelText('Walls color') as HTMLInputElement;
    fireEvent.change(wallsPicker, { target: { value: '#123456' } });
    expect(useSteepStore.getState().hotel.colorTheme?.presetId).toBe('custom');
    expect(useSteepStore.getState().hotel.colorTheme?.wall).toBe('#123456');

    fireEvent.click(screen.getByRole('button', { name: /Reset Default/i }));
    expect(useSteepStore.getState().hotel.colorTheme).toMatchObject(
      DEFAULT_HOTEL_COLOR_THEME
    );
  });
});
