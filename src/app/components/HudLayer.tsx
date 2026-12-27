import { TitleScreenOverlay, SteepHudOverlay } from "@/features/hud";
import {
    BuildModeBar,
    type BuildRotationMode,
    type BuildToolMode,
    type DecorItemId,
    type TableFinishId,
} from "@/features/decor";
import { HealthHubView, type HealthHubTab } from "@/features/clinical";
import { KitchenHandsPanel } from "@/features/kitchen";
import { HotelControlBar, type HotelToolMode } from "@/features/hotel";
import {
    type CafeFlowGuest,
    type CarryingCupState,
} from "@/features/cafe";
import type {
    BuildableHotelRoomType,
    HotelState,
} from "@/features/hotel/types";
import type { KitchenState } from "@/features/kitchen/types";
import type { StationId } from "@/features/world3d/engine";
import type { AppViewMode } from "../types";

export interface HudLayerProps {
    showTitleScreen: boolean;
    playerName: string;
    onChangePlayerName: (name: string) => void;
    onPlay: () => void;
    onLoadDemo: () => void;
    onOpenOptions: () => void;
    buildMode: boolean;
    selectedBuildDecorId: DecorItemId | null;
    buildToolMode: BuildToolMode;
    selectedPlacedId: string | null;
    movingPlacedId: string | null;
    buildRotationDeg: number;
    buildRotationMode: BuildRotationMode;
    onChangeBuildToolMode: (mode: BuildToolMode) => void;
    onSelectPlacedId: (id: string | null) => void;
    onToggleMoveSelected: () => void;
    onRotateSelectedStep: (deltaDeg: number) => void;
    onSetSelectedRotationDeg: (deg: number) => void;
    onSetSelectedFinish: (finishId: TableFinishId) => void;
    onStashSelected: () => void;
    onClearGridWithToast: () => void;
    onToggleRotationMode: () => void;
    onChangeRotationDeg: (deg: number) => void;
    onRotateBuild: (direction?: 1 | -1) => void;
    onSelectDecor: (decorId: DecorItemId | null) => void;
    onExitBuildMode: () => void;
    onOpenShop: () => void;
    owlToast: string | null;
    onDismissOwlToast: () => void;
    onOpenPhone: () => void;
    onOpenRadialWheel: () => void;
    onOpenBrewStation: () => void;
    onOpenBrewGuest: (guestId: string) => void;
    onClickSeatedGuest: (guestId: string) => void;
    onOpenNotes: () => void;
    onOpenBreathe: () => void;
    onOpenSleep: () => void;
    onOpenDemo: () => void;
    onResumeStudy: () => void;
    activeView: AppViewMode;
    cameraViewMode: "cafe" | "tower";
    onChangeView: (view: AppViewMode) => void;
    onToggleCameraView: (mode: "cafe" | "tower") => void;
    onOpenNotifications: () => void;
    onOpenShortcuts: () => void;
    onOpenPantryModal: () => void;
    onOpenGarnishModal: () => void;
    unreadNotificationsCount: number;
    onOpenCertification: () => void;
    onTriggerScholarQuiz: (guestId: string) => void;
    onOpenClinical: (tab?: "brief" | "vitals" | "evidence") => void;
    onSwitchCafeMode?: (mode: "review" | "relax") => void;
    kitchen: KitchenState;
    cafeMode: "idle" | "review" | "relax";
    cafeGuests: readonly CafeFlowGuest[];
    soundEnabled: boolean;
    hotel: HotelState;
    carryingCup: CarryingCupState | null;
    isBedtimeLocked?: boolean;
    showBedtimeOverlay: boolean;
    anyModalOpen: boolean;
    morningRitualOpen: boolean;
    notificationsOpen: boolean;
    shortcutsOpen: boolean;
    healthHubTab: HealthHubTab;
    onChangeHealthHubTab: (tab: HealthHubTab) => void;
    onOpenSchedule: () => void;
    onOpenHealthBreathe: () => void;
    onGoToCafe: () => void;
    onTakeQuickQuizForEvent: (eventId: string) => void;
    onClearTrash: () => void;
    onTogglePrepSlot: () => void;
    onInteractKettle: (idx: number) => void;
    onWalkToStation: (stationId: StationId) => void;
    onSetOwlToast: (msg: string) => void;
    showHotelControlBar: boolean;
    selectedHotelRoomId: string | null;
    onSelectHotelRoom: (id: string | null) => void;
    towerZoomPreset: 0.5 | 1 | 1.5;
    onChangeZoomPreset: (z: 0.5 | 1 | 1.5) => void;
    hotelToolMode: HotelToolMode;
    onChangeHotelToolMode: (m: HotelToolMode) => void;
    selectedBuildRoomType: BuildableHotelRoomType | null;
    onSelectBuildRoomType: (t: BuildableHotelRoomType | null) => void;
    onOpenLoanModal: () => void;
    onOpenReviewsModal: () => void;
    onOpenStatsModal: () => void;
}

export function HudLayer(props: HudLayerProps) {
    const showKitchenHands =
        props.activeView === "cafe" &&
        props.cameraViewMode === "cafe" &&
        props.cafeMode !== "idle" &&
        !props.showTitleScreen &&
        !props.showBedtimeOverlay &&
        !props.anyModalOpen &&
        !props.buildMode;

    return (
        <>
            {props.showTitleScreen ? (
                <TitleScreenOverlay
                    playerName={props.playerName}
                    onChangePlayerName={props.onChangePlayerName}
                    onPlay={props.onPlay}
                    onLoadDemo={props.onLoadDemo}
                    onOpenOptions={props.onOpenOptions}
                />
            ) : props.buildMode ? (
                <BuildModeBar
                    selectedDecorId={props.selectedBuildDecorId}
                    buildToolMode={props.buildToolMode}
                    selectedPlacedId={props.selectedPlacedId}
                    movingPlacedId={props.movingPlacedId}
                    buildRotationDeg={props.buildRotationDeg}
                    buildRotationMode={props.buildRotationMode}
                    onChangeToolMode={props.onChangeBuildToolMode}
                    onSelectPlacedId={props.onSelectPlacedId}
                    onToggleMoveSelected={props.onToggleMoveSelected}
                    onRotateSelectedStep={props.onRotateSelectedStep}
                    onSetSelectedRotationDeg={props.onSetSelectedRotationDeg}
                    onSetSelectedFinish={props.onSetSelectedFinish}
                    onStashSelected={props.onStashSelected}
                    onClearGridWithToast={props.onClearGridWithToast}
                    onToggleRotationMode={props.onToggleRotationMode}
                    onChangeRotationDeg={props.onChangeRotationDeg}
                    onRotate={props.onRotateBuild}
                    onSelectDecor={props.onSelectDecor}
                    onExitBuildMode={props.onExitBuildMode}
                    onOpenShop={props.onOpenShop}
                />
            ) : (
                <SteepHudOverlay
                    owlToast={props.owlToast}
                    onDismissOwlToast={props.onDismissOwlToast}
                    onOpenPhone={props.onOpenPhone}
                    onOpenRadialWheel={props.onOpenRadialWheel}
                    onOpenBrewStation={props.onOpenBrewStation}
                    onOpenBrewGuest={props.onOpenBrewGuest}
                    onClickSeatedGuest={props.onClickSeatedGuest}
                    onOpenNotes={props.onOpenNotes}
                    onOpenBreathe={props.onOpenBreathe}
                    onOpenSleep={props.onOpenSleep}
                    onOpenDemo={props.onOpenDemo}
                    onResumeStudy={props.onResumeStudy}
                    activeView={props.activeView}
                    cameraViewMode={props.cameraViewMode}
                    onChangeView={props.onChangeView}
                    onToggleCameraView={props.onToggleCameraView}
                    onOpenNotifications={props.onOpenNotifications}
                    onOpenShortcuts={props.onOpenShortcuts}
                    unreadNotificationsCount={props.unreadNotificationsCount}
                    onOpenCertification={props.onOpenCertification}
                    onTriggerScholarQuiz={props.onTriggerScholarQuiz}
                    onOpenClinical={props.onOpenClinical}
                    onSwitchCafeMode={props.onSwitchCafeMode}
                    comboStreak={props.kitchen.comboStreak}
                    isBedtimeLocked={props.isBedtimeLocked}
                    topCenterKitchenSlot={
                        showKitchenHands ? (
                            <KitchenHandsPanel
                                kitchen={props.kitchen}
                                activeGuests={props.cafeGuests}
                                soundEnabled={props.soundEnabled}
                                slotsPerFloor={props.hotel.slotsPerFloor}
                                carryingCup={props.carryingCup}
                                onDeliverCarrying={props.onClickSeatedGuest}
                                onOpenPantryModal={props.onOpenPantryModal}
                                onOpenGarnishModal={props.onOpenGarnishModal}
                                visible
                                onClearTrash={props.onClearTrash}
                                onTogglePrepSlot={props.onTogglePrepSlot}
                                onInteractKettle={props.onInteractKettle}
                                onWalkToStation={props.onWalkToStation}
                            />
                        ) : null
                    }
                />
            )}

            <HealthHubView
                open={
                    props.activeView === "health" &&
                    !props.showTitleScreen &&
                    !props.morningRitualOpen &&
                    !props.buildMode &&
                    !props.anyModalOpen &&
                    !props.notificationsOpen &&
                    !props.shortcutsOpen
                }
                activeTab={props.healthHubTab}
                onChangeTab={props.onChangeHealthHubTab}
                onOpenSchedule={props.onOpenSchedule}
                onOpenBreathe={props.onOpenHealthBreathe}
                onOpenCafe={props.onGoToCafe}
                onTakeQuickQuiz={props.onTakeQuickQuizForEvent}
            />

            {props.showHotelControlBar && (
                <HotelControlBar
                    selectedRoomId={props.selectedHotelRoomId}
                    onSelectRoom={props.onSelectHotelRoom}
                    onBackToCafe={props.onGoToCafe}
                    towerZoomPreset={props.towerZoomPreset}
                    onChangeZoomPreset={props.onChangeZoomPreset}
                    hotelToolMode={props.hotelToolMode}
                    onChangeToolMode={props.onChangeHotelToolMode}
                    selectedBuildRoomType={props.selectedBuildRoomType}
                    onSelectBuildRoomType={props.onSelectBuildRoomType}
                    onOpenLoanModal={props.onOpenLoanModal}
                    onOpenReviewsModal={props.onOpenReviewsModal}
                    onOpenStatsModal={props.onOpenStatsModal}
                />
            )}
        </>
    );
}
