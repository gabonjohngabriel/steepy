import type { CourtyardBounds, CourtyardStation, ObstacleAABB, PlayerWorldState } from './types';
import { computeHotelWidthMetrics, getCafePlotSpec } from './plotSpecs';
import { getBrewBarLayout, getCheckInDeskLayout, getWingPropLayouts } from './lobbyLayout';
import { getDynamicCafeTablePositions, getDynamicCourtyardStations, getOutdoorTrashPosition, getSideStationPositions } from './stationPositions';

export function getDynamicCourtyardBounds(
  slotsPerFloor: number,
  plotTier: number
): CourtyardBounds {
  const metrics = computeHotelWidthMetrics(slotsPerFloor);
  const spec = getCafePlotSpec(plotTier);
  const side = getSideStationPositions(slotsPerFloor, plotTier);
  const trash = getOutdoorTrashPosition(slotsPerFloor);
  return {
    minX: Number(
      Math.min(
        -6.75,
        metrics.elevatorMinX - 1.6,
        side.herbGardenX - 0.4,
        side.apothecaryX - 0.4,
        -spec.halfWidth - 1.15
      ).toFixed(2)
    ),
    maxX: Number(
      Math.max(
        6.75,
        metrics.lobbyMaxX + 1.6,
        trash.interactX + 0.5,
        side.catCartX + 0.4,
        spec.halfWidth + 1.15
      ).toFixed(2)
    ),
    minZ: -4.15,
    maxZ: Number(Math.max(5.25, spec.maxZ + 0.05).toFixed(2)),
  };
}

export function getDynamicCourtyardObstacles(
  slotsPerFloor: number,
  plotTier: number
): ObstacleAABB[] {
  const metrics = computeHotelWidthMetrics(slotsPerFloor);
  const brewBar = getBrewBarLayout(slotsPerFloor);
  const checkIn = getCheckInDeskLayout(slotsPerFloor);
  const wingProps = getWingPropLayouts(slotsPerFloor);
  const side = getSideStationPositions(slotsPerFloor, plotTier);
  const trash = getOutdoorTrashPosition(slotsPerFloor);
  const tables = getDynamicCafeTablePositions(plotTier, slotsPerFloor);

  const obstacles: ObstacleAABB[] = [
    {
      id: 'hotel_back_wall',
      minX: metrics.elevatorMinX,
      maxX: metrics.lobbyMaxX,
      minZ: -5.4,
      maxZ: -4.35,
      structural: true,
    },
    {
      id: 'hotel_elevator_shaft',
      minX: metrics.elevatorMinX,
      maxX: metrics.elevatorMaxX,
      minZ: -4.35,
      maxZ: -1.8,
      structural: true,
    },
    {
      id: 'hotel_right_wall',
      minX: Number((metrics.lobbyMaxX - 0.3).toFixed(2)),
      maxX: metrics.lobbyMaxX,
      minZ: -4.35,
      maxZ: -1.8,
      structural: true,
    },
    {
      id: 'check_in_desk',
      minX: checkIn.minX,
      maxX: checkIn.maxX,
      minZ: checkIn.minZ,
      maxZ: checkIn.maxZ,
      structural: true,
    },
    {
      id: 'indoor_brew_bar',
      minX: brewBar.counterMinX,
      maxX: brewBar.counterMaxX,
      minZ: brewBar.counterMinZ,
      maxZ: brewBar.counterMaxZ,
      structural: true,
    },
  ];

  for (const prop of wingProps) {
    obstacles.push({
      id: `wing_${prop.id}`,
      minX: prop.minX,
      maxX: prop.maxX,
      minZ: prop.minZ,
      maxZ: prop.maxZ,
      structural: true,
    });
  }

  tables.forEach(([tx, , tz], idx) => {
    const halfX = idx === 1 ? 0.59 : 0.68;
    const halfZ = idx === 1 ? 0.44 : 0.56;
    obstacles.push({
      id: `cafe_table_${idx}`,
      minX: Number((tx - halfX).toFixed(2)),
      maxX: Number((tx + halfX).toFixed(2)),
      minZ: Number((tz - halfZ).toFixed(2)),
      maxZ: Number((tz + halfZ).toFixed(2)),
    });
  });

  obstacles.push(
    {
      id: 'herb_garden',
      minX: Number((side.herbGardenX - 0.85).toFixed(2)),
      maxX: Number((side.herbGardenX + 0.55).toFixed(2)),
      minZ: Number((side.herbGardenZ - 0.85).toFixed(2)),
      maxZ: Number((side.herbGardenZ + 0.85).toFixed(2)),
    },
    {
      id: 'apothecary_station',
      minX: Number((side.apothecaryX - 0.55).toFixed(2)),
      maxX: Number((side.apothecaryX + 0.55).toFixed(2)),
      minZ: Number((side.apothecaryZ - 0.5).toFixed(2)),
      maxZ: Number((side.apothecaryZ + 0.5).toFixed(2)),
    },
    {
      id: 'breathing_lantern',
      minX: Number((side.lanternX - 0.5).toFixed(2)),
      maxX: Number((side.lanternX + 0.5).toFixed(2)),
      minZ: Number((side.frontZ - 0.5).toFixed(2)),
      maxZ: Number((side.frontZ + 0.5).toFixed(2)),
    },
    {
      id: 'journal_table',
      minX: Number((side.journalX - 0.5).toFixed(2)),
      maxX: Number((side.journalX + 0.5).toFixed(2)),
      minZ: Number((side.frontZ - 0.5).toFixed(2)),
      maxZ: Number((side.frontZ + 0.5).toFixed(2)),
    },
    {
      id: 'cat_cart',
      minX: Number((side.catCartX - 0.85).toFixed(2)),
      maxX: Number((side.catCartX + 0.85).toFixed(2)),
      minZ: Number((side.catCartZ - 0.85).toFixed(2)),
      maxZ: Number((side.catCartZ + 0.85).toFixed(2)),
    },
    {
      id: 'outdoor_trash_bin',
      minX: Number((trash.x - 0.34).toFixed(2)),
      maxX: Number((trash.x + 0.34).toFixed(2)),
      minZ: Number((trash.z - 0.34).toFixed(2)),
      maxZ: Number((trash.z + 0.34).toFixed(2)),
    }
  );

  return obstacles;
}

/**
 * Default walkable Floor 1 stations (matching the default 4-slot Lobby + Patio layout).
 */
export const COURTYARD_STATIONS: readonly CourtyardStation[] =
  getDynamicCourtyardStations(4, 0);

/**
 * Default 2D AABB collision boxes (matching the default 4-slot Lobby + Patio layout).
 */
export const COURTYARD_OBSTACLES: readonly ObstacleAABB[] =
  getDynamicCourtyardObstacles(4, 0);

export const INITIAL_PLAYER_STATE: PlayerWorldState = {
  x: 0.0,
  z: 0.65,
  yaw: 0,
  speed: 0,
  isMoving: false,
};
