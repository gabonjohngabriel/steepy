import { TitleScreenOverlay, SteepHudOverlay } from "@/features/hud";
import {
    BuildModeBar,
    type BuildRotationMode,
    type DecorItemId,
} from "@/features/decor";
import { HealthHubView, type HealthHubTab } from "@/features/clinical";
import { KitchenHandsPanel } from "@/features/kitchen";
import { HotelControlBar, type HotelToolMode } from "@/features/hotel";
import {
    getDrinkBaseMeta,
    type CafeFlowGuest,
    type CarryingCupState,
    type DrinkModifierId,
} from "@/features/cafe";
import type {
    BuildableHotelRoomType,
    HotelState,
} from "@/features/hotel/types";
import type { KitchenState } from "@/features/kitchen/types";
import type { DrinkBaseId } from "@/shared/types";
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
    buildRotationDeg: number;
    buildRotationMode: BuildRotationMode;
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
    onOpenGarnishModal: () => void;
    unreadNotificationsCount: number;
    onOpenCertification: () => void;
    onTriggerScholarQuiz: (guestId: string) => void;
    onOpenClinical: (tab?: "brief" | "vitals" | "evidence") => void;
    kitchen: KitchenState;
    cafeMode: "idle" | "review" | "relax";
    cafeGuests: readonly CafeFlowGuest[];
    nearestKitchenStation: StationId | null;
    soundEnabled: boolean;
    hotel: HotelState;
    pantryPickerPinned: boolean;
    carryingCup: CarryingCupState | null;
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
    onPickBase: (base: DrinkBaseId) => void;
    onToggleGarnish: (modifier: DrinkModifierId) => void;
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
                    buildRotationDeg={props.buildRotationDeg}
                    buildRotationMode={props.buildRotationMode}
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
                    comboStreak={props.kitchen.comboStreak}
                    leftRailKitchenSlot={
                        showKitchenHands ? (
                            <KitchenHandsPanel
                                kitchen={props.kitchen}
                                activeGuests={props.cafeGuests}
                                nearestStation={props.nearestKitchenStation}
                                soundEnabled={props.soundEnabled}
                                slotsPerFloor={props.hotel.slotsPerFloor}
                                forceShowPantry={props.pantryPickerPinned}
                                carryingCup={props.carryingCup}
                                onDeliverCarrying={props.onClickSeatedGuest}
                                onOpenGarnishModal={props.onOpenGarnishModal}
                                visible
                                onPickBase={(base: DrinkBaseId) => {
                                    props.onPickBase(base);
                                    const baseLabel =
                                        getDrinkBaseMeta(base).label;
                                    props.onSetOwlToast(
                                        `Grabbed ${baseLabel} leaves — walk to an empty kettle!`,
                                    );
                                }}
                                onToggleGarnish={props.onToggleGarnish}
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
