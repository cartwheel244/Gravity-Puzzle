import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ALL_OUTCOMES,
  cellScreenCenter,
  createShuffledGame,
  findPlayableFieldTiles,
  getCompatibleOutcomes,
  getSupportedOpenPockets,
  normalizeRotSteps,
  resolveTargetPocketForDropX,
  uvKey,
  validateCandidatePlacement,
} from './engine/puzzleLogic';
import {
  loadCustomPuzzleFiles,
  loadLibraryPuzzleTiles,
} from './engine/tileSlicer';
import {
  DEFAULT_PUZZLE_ID,
  PUZZLE_LIBRARY,
  type PuzzleLibraryEntry,
} from './data/puzzleLibrary';
import { woodAudio } from './engine/woodAudio';
import { initNativeChrome } from './engine/haptics';
import type {
  DropResolution,
  FieldTile,
  OutcomeDefinition,
  OutcomeId,
  PlacedTile,
  RotSteps,
  TileArtwork,
  TileOrigin,
  TileSide,
  VPocket,
} from './types/puzzle';
import { VFrameStage, type StageGeometry } from './components/VFrameStage';
import { FieldTray, type TouchTapMode } from './components/FieldTray';
import { DiamondTile } from './components/DiamondTile';
import { LoadJpegsDialog } from './components/LoadJpegsDialog';
import { DiscoveredDialog } from './components/DiscoveredDialog';
import { HelpDialog } from './components/HelpDialog';
import {
  Volume2,
  VolumeX,
  Award,
  BookOpen,
  Eye,
  EyeOff,
  ChevronDown,
  HelpCircle,
} from 'lucide-react';

interface ActiveDragState {
  pointerId: number;
  pointerType: string;
  tileId: string;
  homeR: number;
  homeC: number;
  side: TileSide;
  rotSteps: RotSteps;
  visualRotSteps: number;
  origin: TileOrigin;
  startClientX: number;
  startClientY: number;
  currentClientX: number;
  currentClientY: number;
  grabOffsetX: number;
  grabOffsetY: number;
  isDragging: boolean; // becomes true once pointer moves > 5px
}

interface HeldTileState {
  tileId: string;
  homeR: number;
  homeC: number;
  side: TileSide;
  rotSteps: RotSteps;
  visualRotSteps: number;
  origin: TileOrigin;
  liftedFromBoard: boolean; // true if picked from board and detached/modified
}

type FlightPhase =
  | 'FREE_FALL'
  | 'SLIDE_45'
  | 'REJECT_SHAKE'
  | 'RETURN_TO_ORIGIN';

interface ActiveFlightState {
  tileId: string;
  homeR: number;
  homeC: number;
  side: TileSide;
  rotSteps: RotSteps;
  visualRotSteps: number;
  origin: TileOrigin;
  phase: FlightPhase;
  clientX: number;
  clientY: number;
  sizePx: number;
  stageX: number;
  stageY: number;
  vy: number;
  vSlide: number;
  contactX: number;
  contactY: number;
  targetPocket: VPocket;
  returnFromX: number;
  returnFromY: number;
  returnFromSize: number;
  returnStartTime: number;
  phaseStartTime: number;
}

function loadDiscoveredOutcomes(
  storageKey: string,
  validOutcomes: readonly OutcomeDefinition[]
): Set<OutcomeId> {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return new Set<OutcomeId>();
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return new Set<OutcomeId>();
    const validIds = new Set<OutcomeId>(validOutcomes.map((o) => o.id));
    return new Set(
      parsed.filter((item): item is OutcomeId =>
        validIds.has(item as OutcomeId)
      )
    );
  } catch {
    return new Set<OutcomeId>();
  }
}

function saveDiscoveredOutcomes(
  storageKey: string,
  ids: ReadonlySet<OutcomeId>
): void {
  try {
    localStorage.setItem(storageKey, JSON.stringify([...ids]));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export const App: React.FC = () => {
  const [selectedPuzzleId, setSelectedPuzzleId] =
    useState<string>(DEFAULT_PUZZLE_ID);
  const activePuzzleEntry = useMemo(
    () =>
      PUZZLE_LIBRARY.find((p) => p.id === selectedPuzzleId) ||
      PUZZLE_LIBRARY[0],
    [selectedPuzzleId]
  );
  const activePuzzleEntryRef = useRef<PuzzleLibraryEntry>(activePuzzleEntry);
  useEffect(() => {
    activePuzzleEntryRef.current = activePuzzleEntry;
  }, [activePuzzleEntry]);
  const puzzleCacheRef = useRef<
    Map<string, { tiles: Record<string, TileArtwork>; frontPreviewUrl: string }>
  >(new Map());
  const [tilesArtwork, setTilesArtwork] = useState<Record<string, TileArtwork>>(
    {}
  );
  const [frontPreviewUrl, setFrontPreviewUrl] = useState<string | null>(null);
  const [isArtworkLoading, setIsArtworkLoading] = useState(true);
  const [usingFallback, setUsingFallback] = useState(false);
  const [isCustomLoaded, setIsCustomLoaded] = useState(false);

  const activeOutcomes = useMemo<readonly OutcomeDefinition[]>(
    () => (isCustomLoaded ? ALL_OUTCOMES : activePuzzleEntry.outcomes),
    [isCustomLoaded, activePuzzleEntry]
  );
  const activeOutcomesRef =
    useRef<readonly OutcomeDefinition[]>(activeOutcomes);
  useEffect(() => {
    activeOutcomesRef.current = activeOutcomes;
  }, [activeOutcomes]);

  const [placedTiles, setPlacedTiles] = useState<PlacedTile[]>([]);
  const placedTilesRef = useRef<PlacedTile[]>([]);
  useEffect(() => {
    placedTilesRef.current = placedTiles;
  }, [placedTiles]);

  const [fieldTiles, setFieldTiles] = useState<FieldTile[]>([]);
  const [completedOutcome, setCompletedOutcome] =
    useState<OutcomeDefinition | null>(null);
  const [discoveredIds, setDiscoveredIds] = useState<Set<OutcomeId>>(() =>
    loadDiscoveredOutcomes(
      activePuzzleEntry.discoveredStorageKey,
      activePuzzleEntry.outcomes
    )
  );

  // Sync discovered outcomes whenever the active puzzle changes
  useEffect(() => {
    setDiscoveredIds(
      loadDiscoveredOutcomes(
        activePuzzleEntry.discoveredStorageKey,
        activePuzzleEntry.outcomes
      )
    );
  }, [activePuzzleEntry.discoveredStorageKey, activePuzzleEntry.outcomes]);

  const [soundEnabled, setSoundEnabled] = useState(true);
  const [globalFlipWaveId, setGlobalFlipWaveId] = useState(0);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const [isLoadDialogOpen, setIsLoadDialogOpen] = useState(false);
  const [isArchiveDialogOpen, setIsArchiveDialogOpen] = useState(false);
  const [isHelpDialogOpen, setIsHelpDialogOpen] = useState(false);
  const [showReferenceOverlay, setShowReferenceOverlay] = useState(false);
  const [referenceOutcomeId, setReferenceOutcomeId] =
    useState<OutcomeId | null>(null);

  // Interactive cursor / selection / drag / physics states
  const [hoveredTileId, setHoveredTileId] = useState<string | null>(null);
  const [hintedTileId, setHintedTileId] = useState<string | null>(null);
  const [nudgeFlipAll, setNudgeFlipAll] = useState(false);
  const nudgeTimerRef = useRef<number | null>(null);
  const [isTouchUI, setIsTouchUI] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(pointer: coarse)').matches ||
        window.innerWidth < 1024
      : false
  );
  const [touchTapMode, setTouchTapMode] = useState<TouchTapMode>('rotate');
  const touchTapModeRef = useRef<TouchTapMode>('rotate');
  useEffect(() => {
    touchTapModeRef.current = touchTapMode;
  }, [touchTapMode]);
  const [lastReturnedSlotIndex, setLastReturnedSlotIndex] = useState<
    number | null
  >(null);
  const fieldTraySectionRef = useRef<HTMLElement | null>(null);
  const [activeDrag, setActiveDrag] = useState<ActiveDragState | null>(null);
  const activeDragRef = useRef<ActiveDragState | null>(null);
  useEffect(() => {
    activeDragRef.current = activeDrag;
  }, [activeDrag]);

  const [heldTile, setHeldTile] = useState<HeldTileState | null>(null);
  const heldTileRef = useRef<HeldTileState | null>(null);
  useEffect(() => {
    heldTileRef.current = heldTile;
  }, [heldTile]);

  const [flight, setFlight] = useState<ActiveFlightState | null>(null);
  const flightRef = useRef<ActiveFlightState | null>(null);

  const [stageHoverPos, setStageHoverPos] = useState<{
    x: number;
    y: number;
  } | null>(null);

  // Layout measurement refs & state
  const stageElRef = useRef<HTMLDivElement | null>(null);
  const [stageGeom, setStageGeom] = useState<StageGeometry>({
    width: 580,
    height: 680,
    tileSize: 66,
    halfDiag: 66 / Math.SQRT2,
    cx0: 290,
    cy0: 540,
  });
  const stageGeomRef = useRef<StageGeometry>(stageGeom);

  const fieldTileSizeRef = useRef<number>(56);
  const [fieldTileSize, setFieldTileSize] = useState(56);
  const slotElementsRef = useRef<Map<number, HTMLDivElement>>(new Map());
  const rafRef = useRef<number | null>(null);

  const updateFlight = useCallback((next: ActiveFlightState | null) => {
    flightRef.current = next;
    setFlight(next);
  }, []);

  const announce = useCallback((msg: string) => {
    setLiveAnnouncement(msg);
  }, []);

  const startFreshShuffledGame = useCallback(
    (silent = false) => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      const { starterTile, fieldTiles: shuffledField } = createShuffledGame();
      placedTilesRef.current = [starterTile];
      setPlacedTiles([starterTile]);
      setFieldTiles(shuffledField);
      setCompletedOutcome(null);
      setReferenceOutcomeId(null);
      setActiveDrag(null);
      setHeldTile(null);
      setHintedTileId(null);
      updateFlight(null);
      if (!silent) {
        woodAudio.playFlip();
        announce(
          'New game shuffled. Starter acorns tile anchored at bottom apex.'
        );
      }
    },
    [announce, updateFlight]
  );

  const loadPuzzleEntry = useCallback(
    async (entry: PuzzleLibraryEntry, silent = false) => {
      const cacheKey = `${entry.id}:${entry.assetCacheKey}`;
      const cached = puzzleCacheRef.current.get(cacheKey);
      if (cached) {
        setSelectedPuzzleId(entry.id);
        setTilesArtwork(cached.tiles);
        setFrontPreviewUrl(cached.frontPreviewUrl);
        setUsingFallback(false);
        setIsCustomLoaded(false);
        startFreshShuffledGame(silent);
        if (!silent) {
          announce(`Loaded puzzle: ${entry.name}.`);
        }
        return;
      }

      setIsArtworkLoading(true);
      const {
        tiles,
        frontPreviewUrl: previewUrl,
        usingFallback: fb,
      } = await loadLibraryPuzzleTiles(entry);
      if (!fb) {
        puzzleCacheRef.current.set(cacheKey, {
          tiles,
          frontPreviewUrl: previewUrl,
        });
      }
      setSelectedPuzzleId(entry.id);
      setTilesArtwork(tiles);
      setFrontPreviewUrl(previewUrl);
      setUsingFallback(fb);
      setIsCustomLoaded(false);
      startFreshShuffledGame(silent);
      setIsArtworkLoading(false);
      if (!silent) {
        announce(`Loaded puzzle: ${entry.name}.`);
      }
    },
    [startFreshShuffledGame, announce]
  );

  // Initialize native Android StatusBar, prune removed-puzzle localStorage keys, & monitor touch/mobile UI mode
  useEffect(() => {
    try {
      const activeKeys = new Set(
        PUZZLE_LIBRARY.map((p) => p.discoveredStorageKey)
      );
      const staleRemovedKeys = [
        'neon_horizon_discovered_outcomes_v1',
        'impossible_atrium_discovered_outcomes_v1',
      ];
      for (const k of staleRemovedKeys) {
        if (!activeKeys.has(k)) {
          localStorage.removeItem(k);
        }
      }
      const savedPuzzleId = localStorage.getItem('selectedPuzzleId');
      if (
        savedPuzzleId &&
        !PUZZLE_LIBRARY.some((p) => p.id === savedPuzzleId)
      ) {
        localStorage.removeItem('selectedPuzzleId');
      }
    } catch {
      // Ignore storage access errors in restricted WebViews
    }
    void initNativeChrome();
    const mq = window.matchMedia('(pointer: coarse)');
    const updateTouch = () => {
      setIsTouchUI(mq.matches || window.innerWidth < 1024);
    };
    updateTouch();
    mq.addEventListener('change', updateTouch);
    window.addEventListener('resize', updateTouch);
    return () => {
      mq.removeEventListener('change', updateTouch);
      window.removeEventListener('resize', updateTouch);
    };
  }, []);

  // Initial load of default library puzzle
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const defaultEntry =
        PUZZLE_LIBRARY.find((p) => p.id === DEFAULT_PUZZLE_ID) ||
        PUZZLE_LIBRARY[0];
      setIsArtworkLoading(true);
      const {
        tiles,
        frontPreviewUrl: previewUrl,
        usingFallback: fb,
      } = await loadLibraryPuzzleTiles(defaultEntry);
      if (cancelled) return;
      if (!fb) {
        puzzleCacheRef.current.set(
          `${defaultEntry.id}:${defaultEntry.assetCacheKey}`,
          {
            tiles,
            frontPreviewUrl: previewUrl,
          }
        );
      }
      setSelectedPuzzleId(defaultEntry.id);
      setTilesArtwork(tiles);
      setFrontPreviewUrl(previewUrl);
      setUsingFallback(fb);
      setIsCustomLoaded(false);
      startFreshShuffledGame(true);
      setIsArtworkLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [startFreshShuffledGame]);

  const handleGeometryChange = useCallback(
    (geom: StageGeometry, el: HTMLDivElement | null) => {
      stageGeomRef.current = geom;
      stageElRef.current = el;
      setStageGeom((prev) => {
        if (
          Math.abs(prev.width - geom.width) < 0.5 &&
          Math.abs(prev.height - geom.height) < 0.5 &&
          Math.abs(prev.tileSize - geom.tileSize) < 0.2
        ) {
          return prev;
        }
        return geom;
      });
    },
    []
  );

  const handleFieldTileSizeChange = useCallback((sizePx: number) => {
    fieldTileSizeRef.current = sizePx;
    setFieldTileSize(sizePx);
  }, []);

  const registerSlotElement = useCallback(
    (slotIndex: number, el: HTMLDivElement | null) => {
      if (el) {
        slotElementsRef.current.set(slotIndex, el);
      } else {
        slotElementsRef.current.delete(slotIndex);
      }
    },
    []
  );

  // Effective placed tiles excluding any board tile currently detached in drag, flight, or held-from-board
  const detachedBoardTileId = useMemo(() => {
    if (activeDrag?.isDragging && activeDrag.origin.type === 'board') {
      return activeDrag.tileId;
    }
    if (flight && flight.origin.type === 'board') {
      return flight.tileId;
    }
    if (heldTile && heldTile.origin.type === 'board') {
      return heldTile.tileId;
    }
    return null;
  }, [activeDrag, flight, heldTile]);

  const effectivePlacedTilesForPhysics = useMemo(() => {
    if (!detachedBoardTileId) return placedTiles;
    return placedTiles.filter((t) => t.tileId !== detachedBoardTileId);
  }, [placedTiles, detachedBoardTileId]);

  const visiblePlacedTiles = useMemo(() => {
    const hiddenId =
      (activeDrag?.isDragging && activeDrag.origin.type === 'board'
        ? activeDrag.tileId
        : null) ||
      (flight && flight.origin.type === 'board' ? flight.tileId : null) ||
      (heldTile?.liftedFromBoard && heldTile.origin.type === 'board'
        ? heldTile.tileId
        : null);
    if (!hiddenId) return placedTiles;
    return placedTiles.filter((t) => t.tileId !== hiddenId);
  }, [placedTiles, activeDrag, flight, heldTile]);

  const occupiedUvKeysForMobility = useMemo(() => {
    const s = new Set<string>();
    for (const pt of visiblePlacedTiles) {
      s.add(uvKey(pt.u, pt.v));
    }
    return s;
  }, [visiblePlacedTiles]);

  const occupiedUvKeysForPockets = useMemo(() => {
    const s = new Set<string>();
    for (const pt of effectivePlacedTilesForPhysics) {
      s.add(uvKey(pt.u, pt.v));
    }
    return s;
  }, [effectivePlacedTilesForPhysics]);

  const openPockets = useMemo(() => {
    return getSupportedOpenPockets(
      occupiedUvKeysForPockets,
      stageGeom.cx0,
      stageGeom.cy0,
      stageGeom.halfDiag
    );
  }, [occupiedUvKeysForPockets, stageGeom]);

  // Coordinate helpers between Viewport Client and VFrameStage Local
  const clientToStage = useCallback(
    (clientX: number, clientY: number): { x: number; y: number } | null => {
      const el = stageElRef.current;
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      return {
        x: clientX - rect.left,
        y: clientY - rect.top,
      };
    },
    []
  );

  const stageToClient = useCallback(
    (stageX: number, stageY: number): { x: number; y: number } => {
      const el = stageElRef.current;
      if (!el) return { x: stageX, y: stageY };
      const rect = el.getBoundingClientRect();
      return {
        x: rect.left + stageX,
        y: rect.top + stageY,
      };
    },
    []
  );

  const isClientOverStageDropZone = useCallback(
    (clientX: number, clientY: number): boolean => {
      const el = stageElRef.current;
      if (!el) return false;
      const rect = el.getBoundingClientRect();
      const g = stageGeomRef.current;
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      return (
        sx >= g.cx0 - 5.9 * g.halfDiag &&
        sx <= g.cx0 + 5.9 * g.halfDiag &&
        sy >= -55 &&
        sy <= rect.height + 10
      );
    },
    []
  );

  // Active drop target resolution while dragging or holding a tile over the V-frame
  const activeDropResolution: DropResolution | null = useMemo(() => {
    if (completedOutcome || openPockets.length === 0) return null;

    if (activeDrag?.isDragging) {
      if (
        !isClientOverStageDropZone(
          activeDrag.currentClientX,
          activeDrag.currentClientY
        )
      ) {
        return null;
      }
      const pt = clientToStage(
        activeDrag.currentClientX,
        activeDrag.currentClientY
      );
      if (!pt) return null;
      return resolveTargetPocketForDropX(openPockets, pt.x);
    }

    if (heldTile && stageHoverPos) {
      return resolveTargetPocketForDropX(openPockets, stageHoverPos.x);
    }

    return null;
  }, [
    completedOutcome,
    openPockets,
    activeDrag,
    heldTile,
    stageHoverPos,
    isClientOverStageDropZone,
    clientToStage,
  ]);

  const getOriginClientCenter = useCallback(
    (origin: TileOrigin): { x: number; y: number; sizePx: number } => {
      if (origin.type === 'field') {
        const slotEl = slotElementsRef.current.get(origin.slotIndex);
        if (slotEl) {
          const r = slotEl.getBoundingClientRect();
          return {
            x: r.left + r.width / 2,
            y: r.top + r.height / 2,
            sizePx: fieldTileSizeRef.current,
          };
        }
        return {
          x: window.innerWidth * 0.72,
          y: window.innerHeight * 0.5,
          sizePx: fieldTileSizeRef.current,
        };
      } else {
        const g = stageGeomRef.current;
        const local = cellScreenCenter(
          origin.u,
          origin.v,
          g.cx0,
          g.cy0,
          g.halfDiag
        );
        const client = stageToClient(local.x, local.y);
        return {
          x: client.x,
          y: client.y,
          sizePx: g.tileSize,
        };
      }
    },
    [stageToClient]
  );

  // Restore a Specific HeldTileState cleanly to its origin
  const restoreHeldTileToOrigin = useCallback((ht: HeldTileState) => {
    if (ht.origin.type === 'board') {
      const orig = ht.origin;
      setPlacedTiles((prev) => {
        const exists = prev.some((p) => p.tileId === ht.tileId);
        if (exists) {
          return prev.map((p) =>
            p.tileId === ht.tileId
              ? {
                  ...p,
                  side: orig.side,
                  rotSteps: orig.rotSteps,
                  visualRotSteps: orig.visualRotSteps,
                }
              : p
          );
        }
        return [
          ...prev,
          {
            tileId: ht.tileId,
            homeR: ht.homeR,
            homeC: ht.homeC,
            u: orig.u,
            v: orig.v,
            boardR: orig.boardR,
            boardC: orig.boardC,
            side: orig.side,
            rotSteps: orig.rotSteps,
            visualRotSteps: orig.visualRotSteps,
            locked: false,
          },
        ];
      });
    }
  }, []);

  const cancelHeldTile = useCallback(() => {
    const curr = heldTileRef.current;
    if (!curr) return;
    restoreHeldTileToOrigin(curr);
    setHeldTile(null);
  }, [restoreHeldTileToOrigin]);

  // Launch 2D V-Trough Gravity Drop Animation
  const launchGravityDrop = useCallback(
    (
      tile: {
        tileId: string;
        homeR: number;
        homeC: number;
        side: TileSide;
        rotSteps: RotSteps;
        visualRotSteps: number;
        origin: TileOrigin;
      },
      releaseStageX: number,
      releaseStageY: number
    ) => {
      const g = stageGeomRef.current;
      const pockets = getSupportedOpenPockets(
        new Set(
          placedTilesRef.current
            .filter((p) => p.tileId !== tile.tileId)
            .map((p) => uvKey(p.u, p.v))
        ),
        g.cx0,
        g.cy0,
        g.halfDiag
      );
      const resolution = resolveTargetPocketForDropX(pockets, releaseStageX);
      if (!resolution) return;

      if (tile.origin.type === 'field') {
        setFieldTiles((prev) =>
          prev.filter((ft) => ft.tileId !== tile.tileId)
        );
      } else {
        setPlacedTiles((prev) =>
          prev.filter((pt) => pt.tileId !== tile.tileId)
        );
      }
      setHeldTile(null);
      setActiveDrag(null);

      const { pocket, contactX, contactY } = resolution;

      let startStageX = releaseStageX;
      let startStageY = releaseStageY;
      let initialPhase: FlightPhase = 'FREE_FALL';
      let initialVy = 130;
      let initialVSlide = 0;

      if (startStageY >= contactY) {
        if (Math.abs(contactX - pocket.x) > 2.5) {
          startStageX = contactX;
          startStageY = contactY;
          initialPhase = 'SLIDE_45';
          initialVSlide = 220;
          woodAudio.playSlopeContact();
        } else {
          startStageX = pocket.x;
          startStageY = Math.min(releaseStageY, pocket.y - 22);
          initialPhase = 'FREE_FALL';
          initialVy = 190;
        }
      }

      const clientPt = stageToClient(startStageX, startStageY);
      const now = performance.now();

      updateFlight({
        tileId: tile.tileId,
        homeR: tile.homeR,
        homeC: tile.homeC,
        side: tile.side,
        rotSteps: tile.rotSteps,
        visualRotSteps: tile.visualRotSteps,
        origin: tile.origin,
        phase: initialPhase,
        clientX: clientPt.x,
        clientY: clientPt.y,
        sizePx: g.tileSize,
        stageX: startStageX,
        stageY: startStageY,
        vy: initialVy,
        vSlide: initialVSlide,
        contactX,
        contactY,
        targetPocket: pocket,
        returnFromX: clientPt.x,
        returnFromY: clientPt.y,
        returnFromSize: g.tileSize,
        returnStartTime: now,
        phaseStartTime: now,
      });
    },
    [stageToClient, updateFlight]
  );

  // Pure 60/120fps Physics & Bounce-Back Loop (strictly side-effect-safe in React 19 StrictMode!)
  const isFlightActive = flight !== null;
  useEffect(() => {
    if (!isFlightActive) return;

    let lastTime = performance.now();
    const GRAVITY = 2750; // px/s^2
    const SLIDE_ACCEL = GRAVITY * Math.SQRT1_2 * 0.82;
    const SHAKE_DURATION_MS = 430;
    const RETURN_DURATION_MS = 370;

    const settleIntoPocket = (curr: ActiveFlightState, now: number) => {
      const pocket = curr.targetPocket;
      const pocketClient = stageToClient(pocket.x, pocket.y);
      const remainingBoard = placedTilesRef.current.filter(
        (pt) => pt.tileId !== curr.tileId
      );
      const allowedOutcomes = activeOutcomesRef.current;
      const validation = validateCandidatePlacement(
        remainingBoard,
        {
          boardR: pocket.r,
          boardC: pocket.c,
          homeR: curr.homeR,
          homeC: curr.homeC,
          side: curr.side,
          rotSteps: curr.rotSteps,
        },
        allowedOutcomes
      );

      if (validation.valid) {
        woodAudio.playSettleClack();
        const newPlaced: PlacedTile = {
          tileId: curr.tileId,
          homeR: curr.homeR,
          homeC: curr.homeC,
          u: pocket.u,
          v: pocket.v,
          boardR: pocket.r,
          boardC: pocket.c,
          side: curr.side,
          rotSteps: 0,
          visualRotSteps: curr.visualRotSteps,
          locked: false,
        };
        const updatedBoard = [...remainingBoard, newPlaced];
        placedTilesRef.current = updatedBoard;
        setPlacedTiles(updatedBoard);
        setHintedTileId(null);
        updateFlight(null);

        if (updatedBoard.length === 25) {
          const entry = activePuzzleEntryRef.current;
          const unveiled =
            validation.compatibleOutcomes[0] || allowedOutcomes[0];
          setCompletedOutcome(unveiled);
          setDiscoveredIds((prev) => {
            const next = new Set(prev);
            next.add(unveiled.id);
            saveDiscoveredOutcomes(entry.discoveredStorageKey, next);
            return next;
          });
          setTimeout(() => {
            woodAudio.playCompletionChord();
          }, 110);
          announce(`Puzzle completed! Unveiled scene: ${unveiled.title}.`);
        } else {
          announce(
            `Tile placed. ${updatedBoard.length} of 25 tiles on board.`
          );
        }
      } else {
        woodAudio.playRejectKnock();
        announce('Tile returned to origin.');
        updateFlight({
          ...curr,
          phase: 'REJECT_SHAKE',
          stageX: pocket.x,
          stageY: pocket.y,
          clientX: pocketClient.x,
          clientY: pocketClient.y,
          phaseStartTime: now,
        });
      }
    };

    const step = (now: number) => {
      const curr = flightRef.current;
      if (!curr) return;

      const dt = Math.min(0.035, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (curr.phase === 'FREE_FALL') {
        const nextVy = curr.vy + GRAVITY * dt;
        const nextStageY = curr.stageY + nextVy * dt;
        const nextStageX =
          curr.stageX + (curr.contactX - curr.stageX) * Math.min(1, dt * 18);

        if (nextStageY >= curr.contactY) {
          const landedX = curr.contactX;
          const landedY = curr.contactY;
          const distToValley = Math.abs(curr.targetPocket.x - landedX);

          if (distToValley <= 1.8) {
            settleIntoPocket(curr, now);
          } else {
            woodAudio.playSlopeContact();
            const client = stageToClient(landedX, landedY);
            updateFlight({
              ...curr,
              phase: 'SLIDE_45',
              stageX: landedX,
              stageY: landedY,
              clientX: client.x,
              clientY: client.y,
              vy: nextVy,
              vSlide: Math.max(210, nextVy * 0.74),
              phaseStartTime: now,
            });
          }
        } else {
          const client = stageToClient(nextStageX, nextStageY);
          updateFlight({
            ...curr,
            stageX: nextStageX,
            stageY: nextStageY,
            vy: nextVy,
            clientX: client.x,
            clientY: client.y,
          });
        }
      } else if (curr.phase === 'SLIDE_45') {
        const nextVSlide = curr.vSlide + SLIDE_ACCEL * dt;
        const dxStep = nextVSlide * Math.SQRT1_2 * dt;
        const remainingDx = curr.targetPocket.x - curr.stageX;

        if (Math.abs(remainingDx) <= dxStep) {
          settleIntoPocket(curr, now);
        } else {
          const dir = Math.sign(remainingDx);
          const nextStageX = curr.stageX + dir * dxStep;
          const nextStageY =
            curr.targetPocket.y - Math.abs(curr.targetPocket.x - nextStageX);
          const client = stageToClient(nextStageX, nextStageY);
          updateFlight({
            ...curr,
            stageX: nextStageX,
            stageY: nextStageY,
            vSlide: nextVSlide,
            clientX: client.x,
            clientY: client.y,
          });
        }
      } else if (curr.phase === 'REJECT_SHAKE') {
        if (now - curr.phaseStartTime >= SHAKE_DURATION_MS) {
          updateFlight({
            ...curr,
            phase: 'RETURN_TO_ORIGIN',
            side: curr.origin.side,
            rotSteps: curr.origin.rotSteps,
            visualRotSteps: curr.origin.visualRotSteps,
            returnFromX: curr.clientX,
            returnFromY: curr.clientY,
            returnFromSize: curr.sizePx,
            returnStartTime: now,
            phaseStartTime: now,
          });
        }
      } else if (curr.phase === 'RETURN_TO_ORIGIN') {
        const elapsed = now - curr.returnStartTime;
        const t = Math.min(1, elapsed / RETURN_DURATION_MS);
        const ease = 1 - Math.pow(1 - t, 3);
        const dest = getOriginClientCenter(curr.origin);

        if (t >= 1) {
          if (curr.origin.type === 'field') {
            const orig = curr.origin;
            setFieldTiles((prev) => {
              if (prev.some((f) => f.tileId === curr.tileId)) return prev;
              return [
                ...prev,
                {
                  tileId: curr.tileId,
                  homeR: curr.homeR,
                  homeC: curr.homeC,
                  slotIndex: orig.slotIndex,
                  side: orig.side,
                  rotSteps: orig.rotSteps,
                  visualRotSteps: orig.visualRotSteps,
                },
              ];
            });
          } else {
            const orig = curr.origin;
            setPlacedTiles((prev) => {
              if (prev.some((p) => p.tileId === curr.tileId)) return prev;
              const next = [
                ...prev,
                {
                  tileId: curr.tileId,
                  homeR: curr.homeR,
                  homeC: curr.homeC,
                  u: orig.u,
                  v: orig.v,
                  boardR: orig.boardR,
                  boardC: orig.boardC,
                  side: orig.side,
                  rotSteps: orig.rotSteps,
                  visualRotSteps: orig.visualRotSteps,
                  locked: false,
                },
              ];
              placedTilesRef.current = next;
              return next;
            });
          }
          updateFlight(null);
        } else {
          updateFlight({
            ...curr,
            clientX: curr.returnFromX + (dest.x - curr.returnFromX) * ease,
            clientY: curr.returnFromY + (dest.y - curr.returnFromY) * ease,
            sizePx:
              curr.returnFromSize +
              (dest.sizePx - curr.returnFromSize) * ease,
          });
        }
      }

      if (flightRef.current) {
        rafRef.current = requestAnimationFrame(step);
      }
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [
    isFlightActive,
    stageToClient,
    getOriginClientCenter,
    updateFlight,
    announce,
  ]);

  // Place a tile cleanly into the Field (specific slot or first open slot 0..23)
  const placeTileIntoFieldSlot = useCallback(
    (
      tile: {
        tileId: string;
        homeR: number;
        homeC: number;
        side: TileSide;
        rotSteps: RotSteps;
        visualRotSteps: number;
        origin: TileOrigin;
      },
      preferredSlotIndex?: number
    ) => {
      woodAudio.playPickup();
      setPlacedTiles((prev) => prev.filter((p) => p.tileId !== tile.tileId));
      setFieldTiles((prev) => {
        const withoutSelf = prev.filter((f) => f.tileId !== tile.tileId);
        const occupiedSlots = new Set(withoutSelf.map((f) => f.slotIndex));

        if (
          preferredSlotIndex !== undefined &&
          !occupiedSlots.has(preferredSlotIndex)
        ) {
          setLastReturnedSlotIndex(preferredSlotIndex);
          return [
            ...withoutSelf,
            {
              tileId: tile.tileId,
              homeR: tile.homeR,
              homeC: tile.homeC,
              slotIndex: preferredSlotIndex,
              side: tile.side,
              rotSteps: tile.rotSteps,
              visualRotSteps: tile.visualRotSteps,
            },
          ];
        }

        if (
          preferredSlotIndex !== undefined &&
          occupiedSlots.has(preferredSlotIndex) &&
          tile.origin.type === 'field'
        ) {
          const originSlot = tile.origin.slotIndex;
          setLastReturnedSlotIndex(preferredSlotIndex);
          return withoutSelf
            .map((f) =>
              f.slotIndex === preferredSlotIndex
                ? { ...f, slotIndex: originSlot }
                : f
            )
            .concat({
              tileId: tile.tileId,
              homeR: tile.homeR,
              homeC: tile.homeC,
              slotIndex: preferredSlotIndex,
              side: tile.side,
              rotSteps: tile.rotSteps,
              visualRotSteps: tile.visualRotSteps,
            });
        }

        let firstOpen = 0;
        for (let s = 0; s < 24; s++) {
          if (!occupiedSlots.has(s)) {
            firstOpen = s;
            break;
          }
        }
        setLastReturnedSlotIndex(firstOpen);
        return [
          ...withoutSelf,
          {
            tileId: tile.tileId,
            homeR: tile.homeR,
            homeC: tile.homeC,
            slotIndex: firstOpen,
            side: tile.side,
            rotSteps: tile.rotSteps,
            visualRotSteps: tile.visualRotSteps,
          },
        ];
      });
      setHeldTile(null);
      setActiveDrag(null);
      announce('Tile placed in Field tray.');
    },
    [announce]
  );

  // PointerDown handlers for Field & Movable Top-Edge Board tiles
  const handleFieldTilePointerDown = useCallback(
    (tile: FieldTile, e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0 || flightRef.current) return;
      const target = e.target as HTMLElement;
      if (target.closest('button') && target !== e.currentTarget) return;

      if (heldTileRef.current && heldTileRef.current.tileId !== tile.tileId) {
        cancelHeldTile();
      }

      const rect = e.currentTarget.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      if (heldTileRef.current?.tileId !== tile.tileId) {
        woodAudio.playPickup();
      }
      setActiveDrag({
        pointerId: e.pointerId,
        pointerType: e.pointerType || 'mouse',
        tileId: tile.tileId,
        homeR: tile.homeR,
        homeC: tile.homeC,
        side: tile.side,
        rotSteps: tile.rotSteps,
        visualRotSteps: tile.visualRotSteps,
        origin: {
          type: 'field',
          slotIndex: tile.slotIndex,
          side: tile.side,
          rotSteps: tile.rotSteps,
          visualRotSteps: tile.visualRotSteps,
        },
        startClientX: e.clientX,
        startClientY: e.clientY,
        currentClientX: centerX,
        currentClientY: centerY,
        grabOffsetX: e.clientX - centerX,
        grabOffsetY: e.clientY - centerY,
        isDragging: false,
      });
    },
    [cancelHeldTile]
  );

  const handleBoardTilePointerDown = useCallback(
    (tile: PlacedTile, e: React.PointerEvent<HTMLDivElement>) => {
      if (
        e.button !== 0 ||
        flightRef.current ||
        tile.locked ||
        completedOutcome
      ) {
        return;
      }

      if (heldTileRef.current && heldTileRef.current.tileId !== tile.tileId) {
        cancelHeldTile();
      }

      const rect = e.currentTarget.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      if (heldTileRef.current?.tileId !== tile.tileId) {
        woodAudio.playPickup();
      }
      setActiveDrag({
        pointerId: e.pointerId,
        pointerType: e.pointerType || 'mouse',
        tileId: tile.tileId,
        homeR: tile.homeR,
        homeC: tile.homeC,
        side: tile.side,
        rotSteps: tile.rotSteps,
        visualRotSteps: tile.visualRotSteps,
        origin: {
          type: 'board',
          u: tile.u,
          v: tile.v,
          boardR: tile.boardR,
          boardC: tile.boardC,
          side: tile.side,
          rotSteps: tile.rotSteps,
          visualRotSteps: tile.visualRotSteps,
        },
        startClientX: e.clientX,
        startClientY: e.clientY,
        currentClientX: centerX,
        currentClientY: centerY,
        grabOffsetX: e.clientX - centerX,
        grabOffsetY: e.clientY - centerY,
        isDragging: false,
      });
    },
    [completedOutcome, cancelHeldTile]
  );

  // Document-level pointermove / pointerup for drag tracking
  const hasActiveDrag = activeDrag !== null;
  useEffect(() => {
    if (!hasActiveDrag) return;

    const findFieldSlotAtPoint = (
      clientX: number,
      clientY: number
    ): number | null => {
      for (const [slotIdx, el] of slotElementsRef.current.entries()) {
        const parentCell = el.parentElement;
        const r = (parentCell || el).getBoundingClientRect();
        if (
          clientX >= r.left &&
          clientX <= r.right &&
          clientY >= r.top &&
          clientY <= r.bottom
        ) {
          return slotIdx;
        }
      }
      return null;
    };

    const onMove = (e: PointerEvent) => {
      const currDrag = activeDragRef.current;
      if (!currDrag || e.pointerId !== currDrag.pointerId) return;
      const dx = e.clientX - currDrag.startClientX;
      const dy = e.clientY - currDrag.startClientY;
      const dist = Math.hypot(dx, dy);
      const threshold = currDrag.pointerType === 'touch' ? 7 : 5;
      const nowDragging = currDrag.isDragging || dist > threshold;

      if (nowDragging && heldTileRef.current) {
        setHeldTile(null);
      }

      // Lift tile slightly above fingertip on touch screens so thumb doesn't occlude artwork & drop pocket
      const touchLiftY =
        nowDragging && currDrag.pointerType === 'touch' ? -46 : 0;

      setActiveDrag((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          isDragging: nowDragging,
          currentClientX: e.clientX - prev.grabOffsetX,
          currentClientY: e.clientY - prev.grabOffsetY + touchLiftY,
        };
      });
    };

    const onUp = (e: PointerEvent) => {
      const currDrag = activeDragRef.current;
      if (!currDrag || e.pointerId !== currDrag.pointerId) return;

      if (!currDrag.isDragging) {
        // Pure tap/click: either rotate +90° clockwise OR flip 180° (when mobile Tap: Flip mode is active), without leaving tile selected
        setActiveDrag(null);
        setHeldTile(null);

        if (currDrag.origin.type === 'field') {
          if (touchTapModeRef.current === 'flip') {
            woodAudio.playFlip();
            const nextSide: TileSide = currDrag.side === 'A' ? 'B' : 'A';
            setFieldTiles((prev) =>
              prev.map((ft) =>
                ft.tileId === currDrag.tileId ? { ...ft, side: nextSide } : ft
              )
            );
            setHintedTileId((prev) =>
              prev === currDrag.tileId ? null : prev
            );
            announce('Tile flipped to opposite side.');
          } else {
            woodAudio.playRotate();
            const nextVisual = currDrag.visualRotSteps + 1;
            const nextRot = normalizeRotSteps(nextVisual);
            setFieldTiles((prev) =>
              prev.map((ft) =>
                ft.tileId === currDrag.tileId
                  ? { ...ft, visualRotSteps: nextVisual, rotSteps: nextRot }
                  : ft
              )
            );
            announce('Tile rotated 90 degrees clockwise.');
          }
        }
        return;
      }

      // Drag finished! Use the visual floating tile center (including touch finger-lift offset) for drop targeting:
      const touchLiftY = currDrag.pointerType === 'touch' ? -46 : 0;
      const releaseCenterX = e.clientX - currDrag.grabOffsetX;
      const releaseCenterY = e.clientY - currDrag.grabOffsetY + touchLiftY;

      if (
        !completedOutcome &&
        isClientOverStageDropZone(releaseCenterX, releaseCenterY)
      ) {
        const stagePt = clientToStage(releaseCenterX, releaseCenterY);
        if (stagePt) {
          launchGravityDrop(currDrag, stagePt.x, stagePt.y);
          return;
        }
      }

      const targetSlot = findFieldSlotAtPoint(e.clientX, e.clientY);
      if (targetSlot !== null) {
        placeTileIntoFieldSlot(currDrag, targetSlot);
        return;
      }

      // Return dragged top-edge Board tile to Field tray in BOTH portrait (below stage) and desktop (right of stage) layouts!
      const trayRect = fieldTraySectionRef.current?.getBoundingClientRect();
      const stageRect = stageElRef.current?.getBoundingClientRect();
      const droppedOverTray =
        trayRect &&
        e.clientX >= trayRect.left - 12 &&
        e.clientX <= trayRect.right + 12 &&
        e.clientY >= trayRect.top - 12 &&
        e.clientY <= trayRect.bottom + 24;
      const droppedPastStage =
        stageRect &&
        (e.clientX > stageRect.right || e.clientY > stageRect.bottom);

      if (
        currDrag.origin.type === 'board' &&
        (droppedOverTray || droppedPastStage)
      ) {
        placeTileIntoFieldSlot(currDrag);
        return;
      }

      if (currDrag.origin.type === 'field') {
        setFieldTiles((prev) =>
          prev.map((ft) =>
            ft.tileId === currDrag.tileId
              ? {
                  ...ft,
                  side: currDrag.side,
                  rotSteps: currDrag.rotSteps,
                  visualRotSteps: currDrag.visualRotSteps,
                }
              : ft
          )
        );
      }
      setActiveDrag(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [
    hasActiveDrag,
    completedOutcome,
    isClientOverStageDropZone,
    clientToStage,
    launchGravityDrop,
    placeTileIntoFieldSlot,
    restoreHeldTileToOrigin,
    announce,
  ]);

  // Individual Field Tile Rotate & Flip actions (100% pure state updaters)
  const rotateFieldTileBySlot = useCallback(
    (slotIndex: number, delta: -1 | 1) => {
      const target = fieldTiles.find((ft) => ft.slotIndex === slotIndex);
      if (!target) return;
      woodAudio.playRotate();
      const nextVisual = target.visualRotSteps + delta;
      const nextRot = normalizeRotSteps(nextVisual);

      setFieldTiles((prev) =>
        prev.map((ft) =>
          ft.slotIndex === slotIndex
            ? { ...ft, visualRotSteps: nextVisual, rotSteps: nextRot }
            : ft
        )
      );
      if (heldTileRef.current?.tileId === target.tileId) {
        setHeldTile((prev) =>
          prev
            ? { ...prev, visualRotSteps: nextVisual, rotSteps: nextRot }
            : null
        );
      }
      announce('Tile rotated 90 degrees.');
    },
    [fieldTiles, announce]
  );

  const flipFieldTileBySlot = useCallback(
    (slotIndex: number) => {
      const target = fieldTiles.find((ft) => ft.slotIndex === slotIndex);
      if (!target) return;
      woodAudio.playFlip();
      const nextSide: TileSide = target.side === 'A' ? 'B' : 'A';

      setFieldTiles((prev) =>
        prev.map((ft) =>
          ft.slotIndex === slotIndex ? { ...ft, side: nextSide } : ft
        )
      );
      if (heldTileRef.current?.tileId === target.tileId) {
        setHeldTile((prev) => (prev ? { ...prev, side: nextSide } : null));
      }
      setHintedTileId((prev) => (prev === target.tileId ? null : prev));
      announce('Tile flipped to opposite side.');
    },
    [fieldTiles, announce]
  );

  // Rotate / Flip currently selected (held) tile
  const rotateHeldTile = useCallback(
    (delta: -1 | 1) => {
      const curr = heldTileRef.current;
      if (!curr) return;
      woodAudio.playRotate();
      const nextVisual = curr.visualRotSteps + delta;
      const nextRot = normalizeRotSteps(nextVisual);

      if (curr.origin.type === 'field') {
        setFieldTiles((prev) =>
          prev.map((ft) =>
            ft.tileId === curr.tileId
              ? { ...ft, visualRotSteps: nextVisual, rotSteps: nextRot }
              : ft
          )
        );
        setHeldTile({
          ...curr,
          visualRotSteps: nextVisual,
          rotSteps: nextRot,
        });
      } else {
        setPlacedTiles((prev) =>
          prev.filter((pt) => pt.tileId !== curr.tileId)
        );
        setHeldTile({
          ...curr,
          visualRotSteps: nextVisual,
          rotSteps: nextRot,
          liftedFromBoard: true,
        });
      }
      announce('Held tile rotated 90 degrees.');
    },
    [announce]
  );

  const flipHeldTile = useCallback(() => {
    const curr = heldTileRef.current;
    if (!curr) return;
    woodAudio.playFlip();
    const nextSide: TileSide = curr.side === 'A' ? 'B' : 'A';

    if (curr.origin.type === 'field') {
      setFieldTiles((prev) =>
        prev.map((ft) =>
          ft.tileId === curr.tileId ? { ...ft, side: nextSide } : ft
        )
      );
      setHeldTile({ ...curr, side: nextSide });
    } else {
      setPlacedTiles((prev) =>
        prev.filter((pt) => pt.tileId !== curr.tileId)
      );
      setHeldTile({
        ...curr,
        side: nextSide,
        liftedFromBoard: true,
      });
    }
    setHintedTileId((prev) => (prev === curr.tileId ? null : prev));
    announce('Held tile flipped.');
  }, [announce]);

  const handleRequestHint = useCallback(() => {
    if (completedOutcome || flightRef.current || fieldTiles.length === 0) {
      return;
    }
    const playable = findPlayableFieldTiles(
      effectivePlacedTilesForPhysics,
      fieldTiles,
      openPockets,
      activeOutcomes
    );
    if (playable.length === 0) {
      // No currently face-up field tile fits an open pocket: gently nudge "Flip All Field Tiles"
      setHintedTileId(null);
      setNudgeFlipAll(true);
      if (nudgeTimerRef.current !== null) {
        window.clearTimeout(nudgeTimerRef.current);
      }
      nudgeTimerRef.current = window.setTimeout(() => {
        setNudgeFlipAll(false);
        nudgeTimerRef.current = null;
      }, 1500);
      woodAudio.playRejectKnock();
      announce('No currently face-up tiles can be placed. Try flipping tiles.');
      return;
    }

    setNudgeFlipAll(false);
    // Cycle cleanly through playable face-up tiles without spoiling or biasing toward any outcome
    const currentIdx = playable.findIndex((ft) => ft.tileId === hintedTileId);
    const chosen =
      currentIdx >= 0
        ? playable[(currentIdx + 1) % playable.length]
        : playable[Math.floor(Math.random() * playable.length)];

    setHintedTileId(chosen.tileId);
    woodAudio.playHint();
    announce('Playable tile highlighted in the Field tray.');

    const slotEl = slotElementsRef.current.get(chosen.slotIndex);
    slotEl?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [
    completedOutcome,
    fieldTiles,
    effectivePlacedTilesForPhysics,
    openPockets,
    activeOutcomes,
    hintedTileId,
    announce,
  ]);

  // Global "Flip All Field Tiles" staggered wave command
  const handleFlipAllFieldTiles = useCallback(() => {
    if (fieldTiles.length === 0) return;
    setHintedTileId(null);
    setNudgeFlipAll(false);
    setGlobalFlipWaveId((id) => id + 1);

    const waveBeats = Math.min(6, fieldTiles.length);
    for (let i = 0; i < waveBeats; i++) {
      woodAudio.playFlip(i * 0.042);
    }

    setFieldTiles((prev) =>
      prev.map((ft) => ({
        ...ft,
        side: ft.side === 'A' ? 'B' : 'A',
      }))
    );

    if (heldTileRef.current?.origin.type === 'field') {
      setHeldTile((prev) =>
        prev ? { ...prev, side: prev.side === 'A' ? 'B' : 'A' } : null
      );
    }
    announce(`Flipped all ${fieldTiles.length} field tiles.`);
  }, [fieldTiles.length, announce]);

  // Keyboard shortcuts: F to flip, Q/Left to rotate -90°, E/R/Right to rotate +90°, Esc to cancel selection
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isLoadDialogOpen || isArchiveDialogOpen || isHelpDialogOpen) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'Escape') {
        if (heldTileRef.current) {
          e.preventDefault();
          cancelHeldTile();
        }
        return;
      }

      if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        handleRequestHint();
        return;
      }

      const isFlip = e.key === 'f' || e.key === 'F';
      const isRotCCW = e.key === 'q' || e.key === 'Q' || e.key === 'ArrowLeft';
      const isRotCW =
        e.key === 'e' ||
        e.key === 'E' ||
        e.key === 'r' ||
        e.key === 'R' ||
        e.key === 'ArrowRight';

      if (!isFlip && !isRotCCW && !isRotCW) return;

      // 1. Active Dragging Tile
      if (activeDragRef.current) {
        e.preventDefault();
        if (isFlip) {
          woodAudio.playFlip();
          const draggedId = activeDragRef.current.tileId;
          setHintedTileId((prev) => (prev === draggedId ? null : prev));
          setActiveDrag((prev) =>
            prev ? { ...prev, side: prev.side === 'A' ? 'B' : 'A' } : null
          );
        } else {
          const delta = isRotCCW ? -1 : 1;
          woodAudio.playRotate();
          setActiveDrag((prev) => {
            if (!prev) return null;
            const nextVisual = prev.visualRotSteps + delta;
            return {
              ...prev,
              visualRotSteps: nextVisual,
              rotSteps: normalizeRotSteps(nextVisual),
            };
          });
        }
        return;
      }

      // 2. Click-Selected Held Tile
      if (heldTileRef.current) {
        e.preventDefault();
        if (isFlip) {
          flipHeldTile();
        } else {
          rotateHeldTile(isRotCCW ? -1 : 1);
        }
        return;
      }

      // 3. Hovered Field Tile or Hovered Movable Top-Edge Board Tile
      if (hoveredTileId && !flightRef.current) {
        const fieldMatch = fieldTiles.find((f) => f.tileId === hoveredTileId);
        if (fieldMatch) {
          e.preventDefault();
          if (isFlip) {
            flipFieldTileBySlot(fieldMatch.slotIndex);
          } else {
            rotateFieldTileBySlot(fieldMatch.slotIndex, isRotCCW ? -1 : 1);
          }
          return;
        }

        const boardMatch = placedTiles.find(
          (p) => p.tileId === hoveredTileId && !p.locked
        );
        if (boardMatch && !completedOutcome) {
          e.preventDefault();
          const nextSide: TileSide = isFlip
            ? boardMatch.side === 'A'
              ? 'B'
              : 'A'
            : boardMatch.side;
          const delta = isFlip ? 0 : isRotCCW ? -1 : 1;
          const nextVisual = boardMatch.visualRotSteps + delta;
          const nextRot = normalizeRotSteps(nextVisual);
          if (isFlip) woodAudio.playFlip();
          else woodAudio.playRotate();

          setPlacedTiles((prev) =>
            prev.filter((pt) => pt.tileId !== boardMatch.tileId)
          );
          setHeldTile({
            tileId: boardMatch.tileId,
            homeR: boardMatch.homeR,
            homeC: boardMatch.homeC,
            side: nextSide,
            rotSteps: nextRot,
            visualRotSteps: nextVisual,
            origin: {
              type: 'board',
              u: boardMatch.u,
              v: boardMatch.v,
              boardR: boardMatch.boardR,
              boardC: boardMatch.boardC,
              side: boardMatch.side,
              rotSteps: boardMatch.rotSteps,
              visualRotSteps: boardMatch.visualRotSteps,
            },
            liftedFromBoard: true,
          });
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isLoadDialogOpen,
    isArchiveDialogOpen,
    isHelpDialogOpen,
    hoveredTileId,
    fieldTiles,
    placedTiles,
    completedOutcome,
    cancelHeldTile,
    flipHeldTile,
    rotateHeldTile,
    flipFieldTileBySlot,
    rotateFieldTileBySlot,
    handleRequestHint,
  ]);

  const handleStagePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const pt = clientToStage(e.clientX, e.clientY);
      if (pt) setStageHoverPos(pt);
    },
    [clientToStage]
  );

  const handleStagePointerLeave = useCallback(() => {
    setStageHoverPos(null);
  }, []);

  const handleStageClickToDrop = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!heldTile || flightRef.current || completedOutcome) return;
      const pt = clientToStage(e.clientX, e.clientY);
      if (!pt) return;
      const res = resolveTargetPocketForDropX(openPockets, pt.x);
      if (!res) return;
      const dropStartY = Math.min(pt.y, res.contactY - 28);
      launchGravityDrop(heldTile, pt.x, dropStartY);
    },
    [heldTile, completedOutcome, clientToStage, openPockets, launchGravityDrop]
  );

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      woodAudio.setEnabled(next);
      if (next) woodAudio.playRotate();
      return next;
    });
  }, []);

  const handleLoadCustomPair = useCallback(
    async (frontFile: File, backFile: File) => {
      const { tiles, frontPreviewUrl: previewUrl } =
        await loadCustomPuzzleFiles(frontFile, backFile);
      setTilesArtwork(tiles);
      setFrontPreviewUrl(previewUrl);
      setUsingFallback(false);
      setIsCustomLoaded(true);
      startFreshShuffledGame();
    },
    [startFreshShuffledGame]
  );

  const handleResetDiscovered = useCallback(() => {
    const empty = new Set<OutcomeId>();
    setDiscoveredIds(empty);
    saveDiscoveredOutcomes(activePuzzleEntry.discoveredStorageKey, empty);
    woodAudio.playRotate();
    announce(`Discovered outcomes reset to 0 of ${activeOutcomes.length}.`);
  }, [
    activePuzzleEntry.discoveredStorageKey,
    activeOutcomes.length,
    announce,
  ]);

  const handleRestoreDefaultArtwork = useCallback(async () => {
    const entry =
      PUZZLE_LIBRARY.find((p) => p.id === selectedPuzzleId) ||
      PUZZLE_LIBRARY[0];
    await loadPuzzleEntry(entry, false);
  }, [selectedPuzzleId, loadPuzzleEntry]);

  const handleSelectLibraryPuzzle = useCallback(
    (puzzleId: string) => {
      const entry = PUZZLE_LIBRARY.find((p) => p.id === puzzleId);
      if (!entry) return;
      void loadPuzzleEntry(entry, false);
    },
    [loadPuzzleEntry]
  );

  const restingBoardCount = effectivePlacedTilesForPhysics.length;
  const totalOutcomes = activeOutcomes.length;
  const compatibleOutcomes = useMemo(
    () =>
      getCompatibleOutcomes(effectivePlacedTilesForPhysics, activeOutcomes),
    [effectivePlacedTilesForPhysics, activeOutcomes]
  );
  const compatibleOutcomeIds = useMemo(
    () => new Set(compatibleOutcomes.map((o) => o.id)),
    [compatibleOutcomes]
  );
  const activeReferenceOutcome = useMemo<OutcomeDefinition | null>(() => {
    if (compatibleOutcomes.length === 0) return activeOutcomes[0] ?? null;
    return (
      compatibleOutcomes.find((o) => o.id === referenceOutcomeId) ??
      compatibleOutcomes[0]
    );
  }, [compatibleOutcomes, referenceOutcomeId, activeOutcomes]);
  const boardTileSize = stageGeom.tileSize;
  const selectedBoardUvKey =
    heldTile && !heldTile.liftedFromBoard && heldTile.origin.type === 'board'
      ? uvKey(heldTile.origin.u, heldTile.origin.v)
      : null;

  const showHeldGhostOnStage =
    Boolean(heldTile) &&
    !activeDrag?.isDragging &&
    !flight &&
    (Boolean(stageHoverPos) || Boolean(heldTile?.liftedFromBoard));

  const heldGhostClientPos = useMemo(() => {
    if (!heldTile || !showHeldGhostOnStage) return null;
    if (stageHoverPos && activeDropResolution) {
      const previewY = Math.min(
        stageHoverPos.y,
        activeDropResolution.contactY - 24
      );
      return stageToClient(activeDropResolution.clampedDropX, previewY);
    }
    if (heldTile.origin.type === 'board') {
      const cellPt = cellScreenCenter(
        heldTile.origin.u,
        heldTile.origin.v,
        stageGeom.cx0,
        stageGeom.cy0,
        stageGeom.halfDiag
      );
      return stageToClient(cellPt.x, cellPt.y - 16);
    }
    return null;
  }, [
    heldTile,
    showHeldGhostOnStage,
    stageHoverPos,
    activeDropResolution,
    stageGeom,
    stageToClient,
  ]);

  return (
    <div className="h-dvh w-full flex flex-col bg-[#150f0a] text-[#f3e7d3] overflow-hidden safe-top safe-bottom">
      {/* Screen-reader polite status live region */}
      <div className="sr-only-live" aria-live="polite">
        {liveAnnouncement}
      </div>

      {/* Top Craftsman Header — Compact 2-Row Thumb Bar on Phones, Single-Row on Desktop */}
      <header className="shrink-0 px-2.5 sm:px-4 py-1.5 sm:py-2.5 border-b border-[#342316] bg-[linear-gradient(180deg,#23170f_0%,#19100a_100%)] shadow-md z-30">
        <div className="max-w-[1600px] mx-auto flex flex-col lg:flex-row lg:items-center lg:justify-between gap-1.5 lg:gap-3">
          {/* Row 1 on Mobile / Left Cluster on Desktop: Brand + Placed + Discovered + Mobile Utility Icons */}
          <div className="flex items-center justify-between lg:justify-start gap-2 sm:gap-3.5">
            <div className="flex items-center gap-2">
              <div
                className="w-5 h-5 sm:w-6 sm:h-6 rounded-[3px] bg-gradient-to-br from-[#f5ebd6] to-[#cfa974] border border-amber-900/70 shadow-inner flex items-center justify-center shrink-0"
                style={{ transform: 'rotate(-45deg)' }}
              >
                <div className="w-2 h-2 sm:w-2.5 sm:h-2.5 border border-[#2a1a0e]" />
              </div>
              <div>
                <h1 className="font-display text-sm sm:text-lg font-bold tracking-wider text-amber-100 leading-none">
                  Gravity Puzzle
                </h1>
                <p className="text-[10px] text-[#ab9071] tracking-wide hidden sm:block xl:whitespace-nowrap mt-0.5">
                  A Multi-Outcome Puzzle with Double-Sided Tiles
                </p>
              </div>
            </div>

            <div className="h-5 w-px bg-[#3b2819] hidden lg:block" />

            <div className="flex items-center gap-1.5 sm:gap-2">
              {/* Strict Non-Spoiler Progress Pill */}
              <div className="inline-flex items-center gap-1 sm:gap-2 px-2 sm:px-3 py-1 rounded-full bg-[#120b07] border border-[#442f1e] text-[11px] sm:text-xs font-medium">
                <span className="text-[#bca182] hidden sm:inline">
                  Tiles Placed:
                </span>
                <span className="font-semibold text-amber-300 tabular-nums">
                  {restingBoardCount}/25
                </span>
              </div>

              {/* Secret Outcomes Discovered Counter */}
              <button
                type="button"
                onClick={() => setIsArchiveDialogOpen(true)}
                className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1 rounded-full bg-[#26190f] hover:bg-[#342315] border border-amber-500/30 text-[11px] sm:text-xs font-medium text-amber-200/90 transition cursor-pointer"
                title="View discovered secret outcomes"
              >
                <Award className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="hidden sm:inline">Discovered:</span>
                <span className="font-semibold text-amber-300 tabular-nums">
                  {discoveredIds.size}/{totalOutcomes}
                </span>
              </button>

              {/* Mobile-only compact Help & Sound icons on Row 1 */}
              <button
                type="button"
                onClick={() => setIsHelpDialogOpen(true)}
                aria-label="How to Play"
                className="lg:hidden p-1.5 rounded-lg bg-[#271b11] active:bg-[#382718] border border-[#4e3521] text-amber-200 transition cursor-pointer"
              >
                <HelpCircle className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={toggleSound}
                aria-label={
                  soundEnabled
                    ? 'Mute wooden tile sounds'
                    : 'Enable wooden tile sounds'
                }
                className={[
                  'lg:hidden p-1.5 rounded-lg border transition cursor-pointer',
                  soundEnabled
                    ? 'bg-[#2a1c11] border-[#4e3521] text-amber-200'
                    : 'bg-[#1a110a] border-[#332215] text-[#7f684f]',
                ].join(' ')}
              >
                {soundEnabled ? (
                  <Volume2 className="w-4 h-4" />
                ) : (
                  <VolumeX className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {/* Row 2 on Mobile / Right Action Toolbar on Desktop */}
          <div className="flex items-center justify-between lg:justify-end gap-1.5 sm:gap-2">
            {/* Prominent Pre-Loaded Puzzle Library Selector */}
            <div className="relative flex-1 sm:flex-initial min-w-0 inline-flex items-center rounded-lg bg-gradient-to-b from-[#3d2815] to-[#27180c] hover:from-[#4a311a] hover:to-[#311f10] border border-amber-400/70 shadow-[0_0_16px_rgba(245,158,11,0.2)] transition">
              <span className="pointer-events-none inline-flex items-center gap-1 pl-2 pr-1.5 py-1.5 border-r border-amber-400/25 text-[10px] font-bold uppercase tracking-wider text-amber-300 shrink-0">
                <BookOpen className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span className="hidden xs:inline sm:inline">
                  Puzzles ({PUZZLE_LIBRARY.length})
                </span>
                <span className="sm:hidden">({PUZZLE_LIBRARY.length})</span>
              </span>
              <label htmlFor="puzzle-library-select" className="sr-only">
                Select Puzzle
              </label>
              <select
                id="puzzle-library-select"
                value={isCustomLoaded ? 'custom' : selectedPuzzleId}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '__load_new__') {
                    setIsLoadDialogOpen(true);
                  } else if (val !== 'custom') {
                    handleSelectLibraryPuzzle(val);
                  }
                }}
                className="w-full sm:w-auto appearance-none bg-transparent pl-2.5 pr-8 py-1.5 text-xs leading-4 font-semibold text-amber-50 truncate focus:outline-none cursor-pointer"
                title={`Choose from ${PUZZLE_LIBRARY.length} built-in puzzles or load your own`}
              >
                {PUZZLE_LIBRARY.map((entry) => (
                  <option
                    key={entry.id}
                    value={entry.id}
                    className="bg-[#1e140c] text-[#f3e7d3]"
                  >
                    {entry.name}
                  </option>
                ))}
                {isCustomLoaded && (
                  <option value="custom" className="bg-[#1e140c] text-amber-200">
                    Custom Puzzle
                  </option>
                )}
                <option
                  value="__load_new__"
                  className="bg-[#1e140c] text-amber-300"
                >
                  + Load New Puzzle…
                </option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-1.5 w-3.5 h-3.5 text-amber-300" />
            </div>

            {/* Compound Reference Image Toggle + Available Reachable Outcome Picker */}
            <div
              className={[
                'inline-flex items-center rounded-lg border text-xs shrink-0 transition',
                Boolean(completedOutcome) || !frontPreviewUrl
                  ? 'opacity-45 pointer-events-none bg-[#271b11] border-[#4e3521]'
                  : showReferenceOverlay
                    ? 'bg-amber-600/20 border-amber-400/65 shadow-[0_0_12px_rgba(245,158,11,0.2)]'
                    : 'bg-[#271b11] border-[#4e3521]',
              ].join(' ')}
            >
              <button
                type="button"
                disabled={!frontPreviewUrl || Boolean(completedOutcome)}
                aria-pressed={showReferenceOverlay}
                onClick={() => setShowReferenceOverlay((prev) => !prev)}
                className={[
                  'inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-l-lg font-medium transition cursor-pointer disabled:cursor-not-allowed',
                  showReferenceOverlay
                    ? 'text-amber-100 hover:bg-amber-500/15'
                    : 'text-[#e7d4b8] hover:text-amber-100 hover:bg-[#382718]',
                ].join(' ')}
                title={
                  showReferenceOverlay
                    ? 'Hide translucent reference image overlay'
                    : `Show translucent reference image (${activeReferenceOutcome?.title ?? 'Front'})`
                }
              >
                {showReferenceOverlay ? (
                  <EyeOff className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                ) : (
                  <Eye className="w-3.5 h-3.5 text-amber-300/90 shrink-0" />
                )}
                <span className="hidden sm:inline">Reference</span>
                <span className="sm:hidden">Ref</span>
              </button>

              <div className="relative inline-flex items-center border-l border-[#4e3521]/85">
                <label htmlFor="reference-outcome-select" className="sr-only">
                  Select Reachable Outcome Reference Image
                </label>
                <select
                  id="reference-outcome-select"
                  disabled={
                    !frontPreviewUrl ||
                    Boolean(completedOutcome) ||
                    compatibleOutcomes.length === 0
                  }
                  value={activeReferenceOutcome?.id ?? ''}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setReferenceOutcomeId(nextId);
                    setShowReferenceOverlay(true);
                    woodAudio.playRotate();
                    const picked = compatibleOutcomes.find(
                      (o) => o.id === nextId
                    );
                    if (picked) {
                      announce(`Reference image set to ${picked.title}.`);
                    }
                  }}
                  className="appearance-none bg-transparent pl-2 pr-6 py-1.5 text-[11px] sm:text-xs leading-4 font-medium text-amber-100 max-w-[104px] sm:max-w-[175px] truncate focus:outline-none cursor-pointer disabled:cursor-not-allowed"
                  title="Choose any currently reachable outcome to preview as the reference image"
                >
                  {compatibleOutcomes.map((outcome) => (
                    <option
                      key={outcome.id}
                      value={outcome.id}
                      className="bg-[#1e140c] text-[#f3e7d3]"
                    >
                      {outcome.title}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-1.5 w-3 h-3 text-amber-300/90" />
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsHelpDialogOpen(true)}
              className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#271b11] hover:bg-[#382718] border border-[#4e3521] text-[#e7d4b8] hover:text-amber-100 font-medium text-xs transition cursor-pointer"
              title="Animated guide: how to play Gravity Puzzle"
            >
              <HelpCircle className="w-3.5 h-3.5 text-amber-300/90" />
              <span>Help</span>
            </button>

            <button
              type="button"
              onClick={toggleSound}
              aria-label={
                soundEnabled
                  ? 'Mute wooden tile sounds'
                  : 'Enable wooden tile sounds'
              }
              title={
                soundEnabled
                  ? 'Wooden clack audio: ON'
                  : 'Wooden clack audio: OFF'
              }
              className={[
                'hidden lg:inline-flex p-1.5 rounded-lg border text-xs transition cursor-pointer',
                soundEnabled
                  ? 'bg-[#2a1c11] hover:bg-[#3a2718] border-[#4e3521] text-amber-200'
                  : 'bg-[#1a110a] hover:bg-[#271a10] border-[#332215] text-[#7f684f]',
              ].join(' ')}
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {/* Live Dynamic Outcome Filtering HUD Strip — Wraps cleanly on Mobile (<=768px) & Single-Row on Desktop */}
        <div
          aria-label="Reachable Outcomes Live HUD"
          className="max-w-[1600px] mx-auto mt-1.5 pt-1.5 border-t border-[#2f1f13]/90 flex flex-wrap md:flex-nowrap items-center gap-1 sm:gap-1.5 md:overflow-x-auto no-scrollbar"
        >
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#b69a79] shrink-0 mr-0.5">
            Reachable ({compatibleOutcomes.length}/{totalOutcomes}):
          </span>
          {activeOutcomes.map((outcome) => {
            const isReachable = compatibleOutcomeIds.has(outcome.id);
            const isLockedBranch =
              isReachable && compatibleOutcomes.length === 1;
            const isUnlockedInArchive = discoveredIds.has(outcome.id);
            const isPreviewedAsReference =
              showReferenceOverlay &&
              !completedOutcome &&
              isReachable &&
              activeReferenceOutcome?.id === outcome.id;
            return (
              <button
                key={outcome.id}
                type="button"
                disabled={!isReachable || Boolean(completedOutcome)}
                aria-pressed={isPreviewedAsReference}
                data-outcome-id={outcome.id}
                data-reachable={isReachable ? 'true' : 'false'}
                onClick={() => {
                  if (!isReachable || completedOutcome) return;
                  if (isPreviewedAsReference) {
                    setShowReferenceOverlay(false);
                    announce('Reference image hidden.');
                  } else {
                    setReferenceOutcomeId(outcome.id);
                    setShowReferenceOverlay(true);
                    woodAudio.playRotate();
                    announce(`Reference image set to ${outcome.title}.`);
                  }
                }}
                title={`${outcome.title} — ${
                  isReachable
                    ? isPreviewedAsReference
                      ? 'Showing as Reference Image (click to hide)'
                      : 'Reachable (click to preview as Reference Image)'
                    : 'Pruned by placed zone tiles (lift top-edge tile to reopen)'
                }`}
                className={[
                  'inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-0.5 rounded-full border text-[10px] sm:text-[11px] whitespace-nowrap shrink-0 transition-all duration-200',
                  isPreviewedAsReference
                    ? 'bg-amber-500/30 border-amber-300 text-amber-50 ring-1 ring-amber-300/60 shadow-[0_0_12px_rgba(245,158,11,0.3)] cursor-pointer'
                    : isLockedBranch
                      ? 'bg-amber-500/20 hover:bg-amber-500/30 border-amber-400/80 text-amber-100 shadow-[0_0_10px_rgba(245,158,11,0.25)] cursor-pointer'
                      : isReachable
                        ? 'bg-[#25180e] hover:bg-[#332113] border-amber-500/40 hover:border-amber-400/70 text-[#f1dfc5] cursor-pointer'
                        : 'bg-[#140d08]/70 border-[#2a1c12] text-[#6d5841] opacity-55 cursor-not-allowed',
                ].join(' ')}
              >
                {isPreviewedAsReference ? (
                  <Eye className="w-2.5 h-2.5 text-amber-300 shrink-0" />
                ) : (
                  <span
                    className={[
                      'w-1.5 h-1.5 rounded-full shrink-0 transition-colors',
                      isLockedBranch
                        ? 'bg-amber-300 shadow-[0_0_6px_rgba(252,211,77,0.95)]'
                        : isReachable
                          ? 'bg-emerald-400 shadow-[0_0_5px_rgba(52,211,153,0.75)]'
                          : 'bg-[#4b3826]',
                    ].join(' ')}
                  />
                )}
                <span
                  className={[
                    'font-medium max-w-[150px] sm:max-w-[245px] truncate',
                    !isReachable ? 'line-through decoration-[#6d5841]/80' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  {outcome.title}
                </span>
                {isUnlockedInArchive && (
                  <span
                    className="text-[9px] text-amber-300/85"
                    aria-label="Previously discovered"
                  >
                    ★
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Responsive Stage: Portrait Phone Split (V-Frame Top / 2-Page Touch Tray Bottom) & Desktop Two-Column */}
      <main className="flex-1 min-h-0 max-w-[1600px] w-full mx-auto p-1.5 sm:p-3 flex flex-col lg:flex-row gap-1.5 sm:gap-3">
        {isArtworkLoading ? (
          <div className="w-full flex-1 flex items-center justify-center">
            <div className="text-center space-y-2">
              <div
                className="w-10 h-10 mx-auto border-2 border-amber-400 border-t-transparent rounded-sm animate-spin"
                style={{ transform: 'rotate(-45deg)' }}
              />
              <p className="text-xs text-[#cbb495] tracking-wider uppercase">
                Slicing 25 Double-Sided Basswood Tiles…
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* Top (Portrait Phone) / Left (Desktop): Vertical V-Frame Stand */}
            <section
              aria-label="Vertical V-Frame Puzzle Board"
              className="w-full flex-[1.14] min-h-0 lg:flex-none lg:w-[48%] xl:w-[46%] lg:h-full"
            >
              <VFrameStage
                tilesArtwork={tilesArtwork}
                placedTiles={visiblePlacedTiles}
                occupiedUvKeys={occupiedUvKeysForMobility}
                openPockets={openPockets}
                activeDropResolution={activeDropResolution}
                isHoldingOrDragging={
                  Boolean(activeDrag?.isDragging) || Boolean(heldTile)
                }
                heldCursorStagePos={
                  activeDrag?.isDragging
                    ? clientToStage(
                        activeDrag.currentClientX,
                        activeDrag.currentClientY
                      )
                    : stageHoverPos
                }
                selectedBoardUvKey={selectedBoardUvKey}
                completedOutcome={completedOutcome}
                discoveredCount={discoveredIds.size}
                totalOutcomes={totalOutcomes}
                referenceOutcome={activeReferenceOutcome}
                frontPreviewUrl={frontPreviewUrl}
                showReferenceOverlay={showReferenceOverlay}
                isTouchUI={isTouchUI}
                onGeometryChange={handleGeometryChange}
                onBoardTilePointerDown={handleBoardTilePointerDown}
                onHoverTile={setHoveredTileId}
                onStagePointerMove={handleStagePointerMove}
                onStagePointerLeave={handleStagePointerLeave}
                onStageClickToDrop={handleStageClickToDrop}
                onNewGame={() => startFreshShuffledGame(false)}
              />
            </section>

            {/* Bottom (Portrait Phone) / Right (Desktop): Organized Diamond Field Tray */}
            <section
              ref={fieldTraySectionRef}
              aria-label="Diamond Field Tile Tray"
              className="w-full flex-1 min-h-0 lg:h-full"
            >
              <FieldTray
                tilesArtwork={tilesArtwork}
                fieldTiles={fieldTiles}
                selectedTile={
                  heldTile
                    ? {
                        tileId: heldTile.tileId,
                        fromBoard: heldTile.origin.type === 'board',
                      }
                    : null
                }
                hintedTileId={hintedTileId}
                activeFlightTileId={
                  (activeDrag?.isDragging ? activeDrag.tileId : null) ||
                  flight?.tileId ||
                  null
                }
                globalFlipWaveId={globalFlipWaveId}
                isTouchUI={isTouchUI}
                touchTapMode={touchTapMode}
                lastReturnedSlotIndex={lastReturnedSlotIndex}
                canRequestHint={
                  fieldTiles.length > 0 && !flight && !completedOutcome
                }
                onRequestHint={handleRequestHint}
                canFlipAll={fieldTiles.length > 0 && !flight}
                nudgeFlipAll={nudgeFlipAll}
                onFlipAllFieldTiles={handleFlipAllFieldTiles}
                onTouchTapModeChange={setTouchTapMode}
                onFieldTilePointerDown={handleFieldTilePointerDown}
                onFlipFieldTile={flipFieldTileBySlot}
                onEmptySlotClick={(slotIndex) => {
                  if (heldTile) {
                    placeTileIntoFieldSlot(heldTile, slotIndex);
                  }
                }}
                onFlipSelected={flipHeldTile}
                onReturnSelectedToField={() => {
                  if (heldTile) {
                    placeTileIntoFieldSlot(heldTile);
                  }
                }}
                onCancelSelected={cancelHeldTile}
                onHoverTile={setHoveredTileId}
                registerSlotElement={registerSlotElement}
                onFieldTileSizeChange={handleFieldTileSizeChange}
              />
            </section>
          </>
        )}
      </main>

      {/* Compact Desktop Keyboard Controls Hint Bar (hidden on touch/mobile phones!) */}
      <footer className="hidden lg:block shrink-0 px-4 py-1.5 border-t border-[#2d1e13] bg-[#140d08] text-[11px] text-[#a78d6e]">
        <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-center sm:justify-between gap-x-4 gap-y-1">
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5">
            <span>
              <strong className="text-[#dec7a6]">Drop:</strong> Drag tile above
              V-Frame mouth and release
            </span>
            <span className="text-[#4c3421]">•</span>
            <span>
              <strong className="text-[#dec7a6]">Flip 180°:</strong>{' '}
              <kbd className="px-1 rounded bg-[#24180f] border border-[#3e2a1b] text-[#e6d2b5]">
                F
              </kbd>{' '}
              or corner icon
            </span>
            <span className="text-[#4c3421]">•</span>
            <span>
              <strong className="text-[#dec7a6]">Rotate 90°:</strong> Click tile
              or{' '}
              <kbd className="px-1 rounded bg-[#24180f] border border-[#3e2a1b] text-[#e6d2b5]">
                R
              </kbd>
            </span>
            <span className="text-[#4c3421]">•</span>
            <span>
              <strong className="text-[#dec7a6]">Hint:</strong>{' '}
              <kbd className="px-1 rounded bg-[#24180f] border border-[#3e2a1b] text-[#e6d2b5]">
                H
              </kbd>
            </span>
          </div>
          <div className="hidden xl:block text-[#8c7458]">
            Uncovered top-edge board tiles can be lifted, reoriented, or
            returned to the tray
          </div>
        </div>
      </footer>

      {/* Floating Dragging Tile Overlay */}
      {activeDrag?.isDragging && tilesArtwork[activeDrag.tileId] && (
        <div
          className="pointer-events-none fixed z-50"
          style={{
            left: `${activeDrag.currentClientX}px`,
            top: `${activeDrag.currentClientY}px`,
            transform: 'translate(-50%, -50%)',
          }}
        >
          <DiamondTile
            artwork={tilesArtwork[activeDrag.tileId]}
            side={activeDrag.side}
            visualRotSteps={activeDrag.visualRotSteps}
            sizePx={
              isClientOverStageDropZone(
                activeDrag.currentClientX,
                activeDrag.currentClientY
              )
                ? boardTileSize
                : Math.max(fieldTileSize, boardTileSize * 0.92)
            }
            variant="floating"
          />
        </div>
      )}

      {/* Floating Click-Held Ghost Preview above V-Frame */}
      {heldTile && heldGhostClientPos && tilesArtwork[heldTile.tileId] && (
        <div
          className="pointer-events-none fixed z-40 opacity-88"
          style={{
            left: `${heldGhostClientPos.x}px`,
            top: `${heldGhostClientPos.y}px`,
            transform: 'translate(-50%, -50%)',
          }}
        >
          <DiamondTile
            artwork={tilesArtwork[heldTile.tileId]}
            side={heldTile.side}
            visualRotSteps={heldTile.visualRotSteps}
            sizePx={boardTileSize}
            variant="floating"
            isSelected={true}
          />
        </div>
      )}

      {/* Active 60fps Gravity Free-Fall / 45° Slide / Crimson Reject Shake / Return-to-Origin Overlay */}
      {flight && tilesArtwork[flight.tileId] && (
        <div
          className="pointer-events-none fixed z-50"
          style={{
            left: `${flight.clientX}px`,
            top: `${flight.clientY}px`,
            transform: 'translate(-50%, -50%)',
          }}
        >
          <DiamondTile
            artwork={tilesArtwork[flight.tileId]}
            side={flight.side}
            visualRotSteps={flight.visualRotSteps}
            sizePx={flight.sizePx}
            variant={flight.phase === 'REJECT_SHAKE' ? 'board' : 'floating'}
            isRejecting={flight.phase === 'REJECT_SHAKE'}
            disableTransitions={
              flight.phase === 'FREE_FALL' || flight.phase === 'SLIDE_45'
            }
          />
        </div>
      )}

      {/* Accessible Native Modal Dialogs */}
      <LoadJpegsDialog
        isOpen={isLoadDialogOpen}
        usingFallback={usingFallback}
        isCustomLoaded={isCustomLoaded}
        onClose={() => setIsLoadDialogOpen(false)}
        onLoadPair={handleLoadCustomPair}
        onRestoreDefault={handleRestoreDefaultArtwork}
      />

      <DiscoveredDialog
        isOpen={isArchiveDialogOpen}
        puzzleName={isCustomLoaded ? 'Custom Puzzle' : activePuzzleEntry.name}
        outcomes={activeOutcomes}
        discoveredIds={discoveredIds}
        onClose={() => setIsArchiveDialogOpen(false)}
        onResetDiscovered={handleResetDiscovered}
      />

      <HelpDialog
        isOpen={isHelpDialogOpen}
        onClose={() => setIsHelpDialogOpen(false)}
      />
    </div>
  );
};

export default App;
