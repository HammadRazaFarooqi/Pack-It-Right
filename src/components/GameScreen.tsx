import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  AlertTriangle,
  ArrowUp,
  CheckCircle2,
  Grid3X3,
  Info,
  Lightbulb,
  Pause,
  Plus,
  RotateCcw,
  RotateCw,
  Snowflake,
  Trash2,
  Undo2,
} from 'lucide-react-native';
import type { BagDecoration } from '../domain/customization';
import { formatPrice, getReceipt, scannedItems, scanNext } from '../domain/checkout';
import { CheckoutBelt } from './CheckoutBelt';
import { repairOrderItems, snapAxis } from '../domain/packingState';
import { getBagSpec, getGrocerySpec } from '../domain/catalog';
import {
  BagInstance,
  CosmeticBagTheme,
  OrderPackingState,
  OrderSpec,
  OrderValidationResult,
  Orientation,
  PlacedItem,
  SettingsState,
} from '../domain/types';
import {
  checkPlacement,
  getFootprint,
  validateOrder,
} from '../domain/validator';
import { soundEngine } from '../services/feedback';
import { ActiveDragPreview, BagViewport, HintTarget } from './BagViewport';
import { CheckoutCounterScene } from './art/CheckoutSceneArt';
import { GroceryArt } from './art/GroceryArt';

interface GameScreenProps {
  order: OrderSpec;
  initialState: OrderPackingState;
  settings: SettingsState;
  activeTheme: CosmeticBagTheme;
  checkoutPaid: boolean;
  storeName: string;
  bagDecoration: BagDecoration;
  unlockedBagUpgrade: boolean;
  isPaused: boolean;
  onPauseToggle: (paused: boolean) => void;
  onStateCommit: (state: OrderPackingState) => void;
  onResetOrder: () => void;
  onOrderComplete: (validation: OrderValidationResult, state: OrderPackingState) => void;
  onExitHome: () => void;
  onOpenSettings: () => void;
}

interface WindowRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface DragSession {
  instanceId: string;
  specId: string;
  source: 'counter' | 'bag';
  sourceBagId?: string;
  originalPlaced?: PlacedItem;
  orientation: Orientation;
  clientX: number;
  clientY: number;
  pointerOffsetX: number;
  pointerOffsetY: number;
  initialScale: number;
  pickupX: number;
  pickupY: number;
  scale: number;
  hoverBagTabId: string | null;
  hoverCounter: boolean;
  preview: ActiveDragPreview | null;
}

export function createInitialOrderState(order: OrderSpec): OrderPackingState {
  const initialBagId = 'bag_1';
  return {
    orderId: order.id,
    scannedItemIds: [],
    counterItemIds: order.items.map((i) => i.instanceId),
    bags: [
      {
        bagInstanceId: initialBagId,
        specId: order.initialBagSpecId,
        items: [],
      },
    ],
    activeBagId: initialBagId,
  };
}

export const GameScreen: React.FC<GameScreenProps> = ({
  order,
  initialState,
  settings,
  activeTheme,
  checkoutPaid,
  storeName,
  bagDecoration,
  unlockedBagUpgrade,
  isPaused,
  onPauseToggle,
  onStateCommit,
  onResetOrder,
  onOrderComplete,
  onExitHome,
  onOpenSettings,
}) => {
  const allowedBagSpecIds = useMemo(() => {
    const ids = order.allowedBagSpecIds;
    const paper = ids.filter((id) => getBagSpec(id).bagType === 'paper');
    if (!unlockedBagUpgrade || !paper.length || paper.some((id) => getBagSpec(id).maxWeight >= 16)) return ids;
    return [...ids, 'kraft_large_premium'];
  }, [order.allowedBagSpecIds, unlockedBagUpgrade]);
  const [state, setState] = useState<OrderPackingState>(initialState);
  const [undoStack, setUndoStack] = useState<OrderPackingState[]>([]);
  const [counterOrientations, setCounterOrientations] = useState<Record<string, Orientation>>({});
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [gridAssist, setGridAssist] = useState<boolean>(settings.gridAssistDefault);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [lastSettledId, setLastSettledId] = useState<string | null>(null);
  const [rejectedItemId, setRejectedItemId] = useState<string | null>(null);
  const isLifting = checkoutPaid;
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showBagPicker, setShowBagPicker] = useState(false);
  const [hintTarget, setHintTarget] = useState<HintTarget | null>(null);
  const [dragSession, renderDragSession] = useState<DragSession | null>(null);
  const activeDragRef = useRef<DragSession | null>(null);
  const dragFrame = useRef<number | null>(null);
  const pendingPointer = useRef({ x: 0, y: 0 });
  const dragPreviews = useRef(new Map<string, ActiveDragPreview>());
  const [dragPosition] = useState(() => new Animated.ValueXY({ x: 0, y: 0 }, { useNativeDriver: true }));
  const [dragScale] = useState(() => new Animated.Value(1, { useNativeDriver: true }));
  const setDragSession = useCallback((session: DragSession | null) => {
    const previous = activeDragRef.current;
    activeDragRef.current = session;
    if (!session) {
      dragPreviews.current.clear();
      if (dragFrame.current !== null) cancelAnimationFrame(dragFrame.current);
      dragFrame.current = null;
    }
    if (session) {
      dragScale.setValue(session.scale);
      dragPosition.setValue({
        x: session.clientX - session.pointerOffsetX * session.scale - rootRectRef.current.x,
        y: session.clientY - session.pointerOffsetY * session.scale - rootRectRef.current.y,
      });
    }
    // Pointer movement changes only the sprite transform. React updates when the drop target changes.
    if (!session || !previous || previous.instanceId !== session.instanceId
      || previous.preview !== session.preview || previous.hoverCounter !== session.hoverCounter
      || previous.hoverBagTabId !== session.hoverBagTabId) {
      renderDragSession(session);
    }
  }, [dragPosition, dragScale]);

  const [stageSize, setStageSize] = useState({ width: 360, height: 260 });
  const [counterContainerW, setCounterContainerW] = useState(340);
  const [counterContentW, setCounterContentW] = useState(0);

  const rootRef = useRef<React.ComponentRef<typeof View> | null>(null);
  const gridRef = useRef<React.ComponentRef<typeof View> | null>(null);
  const counterZoneRef = useRef<React.ComponentRef<typeof View> | null>(null);
  const bagTabRefs = useRef<Record<string, React.ComponentRef<typeof View> | null>>({});

  const rootRectRef = useRef<WindowRect>({ x: 0, y: 0, width: 360, height: 760 });
  const gridRectRef = useRef<WindowRect | null>(null);
  const counterRectRef = useRef<WindowRect | null>(null);
  const bagTabRectsRef = useRef<Record<string, WindowRect>>({});

  const timersRef = useRef(new Set<ReturnType<typeof setTimeout>>());

  const scheduleTimeout = useCallback((fn: () => void, ms: number) => {
    const id = setTimeout(() => {
      timersRef.current.delete(id);
      fn();
    }, ms);
    timersRef.current.add(id);
    return id;
  }, []);

  useEffect(() => {
    return () => {
      timersRef.current.forEach(clearTimeout);
      if (dragFrame.current !== null) cancelAnimationFrame(dragFrame.current);
    };
  }, []);

  // Sync if order or initialState resets from parent
  useEffect(() => {
    setState(initialState);
    setUndoStack([]);
    setCounterOrientations({});
    setSelectedItemId(null);
    setFeedbackMsg(null);
    setShowBagPicker(false);
    setHintTarget(null);
    setDragSession(null);
  }, [order.id, initialState]);

  // Cancel drag cleanly when paused
  useEffect(() => {
    if (isPaused) {
      setDragSession(null);
    }
  }, [isPaused]);

  const activeBag = useMemo(
    () => state.bags.find((b) => b.bagInstanceId === state.activeBagId) ?? state.bags[0],
    [state],
  );
  const activeBagSpec = getBagSpec(activeBag.specId);

  const cellSize = useMemo(() => {
    const maxW = Math.max(100, stageSize.width - 55);
    const maxH = Math.max(60, stageSize.height - 54);
    const byW = Math.floor(maxW / activeBagSpec.width);
    const byH = Math.floor(maxH / activeBagSpec.height);
    return Math.max(14, Math.min(74, byW, byH));
  }, [stageSize, activeBagSpec.width, activeBagSpec.height]);

  const validation = useMemo(() => validateOrder(order, state), [order, state]);
  const activeBagValidation = validation.bagResults[activeBag.bagInstanceId];

  const orderItemMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const entry of order.items) {
      map[entry.instanceId] = entry.specId;
    }
    return map;
  }, [order]);

  const measureAllDropZones = useCallback(() => {
    rootRef.current?.measure((_left, _top, width, height, x, y) => {
      if (width > 0 && height > 0) {
        rootRectRef.current = { x, y, width, height };
      }
    });
    gridRef.current?.measure((_left, _top, width, height, x, y) => {
      if (width > 0 && height > 0) {
        gridRectRef.current = { x, y, width, height };
      }
    });
    counterZoneRef.current?.measure((_left, _top, width, height, x, y) => {
      if (width > 0 && height > 0) {
        counterRectRef.current = { x, y, width, height };
      }
    });
    Object.entries(bagTabRefs.current).forEach(([bagId, view]) => {
      view?.measure((_left, _top, width, height, x, y) => {
        if (width > 0 && height > 0) {
          bagTabRectsRef.current[bagId] = { x, y, width, height };
        }
      });
    });
  }, []);

  useEffect(() => {
    const t = setTimeout(measureAllDropZones, 60);
    return () => clearTimeout(t);
  }, [state.bags, activeBag.bagInstanceId, stageSize, measureAllDropZones]);

  const commitState = useCallback(
    (next: OrderPackingState, pushUndo = true) => {
      const clean = repairOrderItems(order, next);
      if (pushUndo) {
        setUndoStack((prev) => [...prev.slice(-24), state]);
      }
      setHintTarget(null);
      setState(clean);
      onStateCommit(clean);
    },
    [state, onStateCommit, order],
  );

  const scanned = useMemo(() => new Set(scannedItems(state)), [state]);
  const nextToScan = order.items.find((item) => !scanned.has(item.instanceId));
  const trayItems = useMemo(() => [...new Set(state.counterItemIds)].filter((id) => scanned.has(id)), [scanned, state.counterItemIds]);
  const receipt = useMemo(() => getReceipt(order, state), [order, state]);
  const scanState = useRef(state);
  scanState.current = state;
  const handleScan = useCallback((instanceId: string) => {
    if (isPaused || isLifting || activeDragRef.current) return;
    const current = scanState.current;
    const next = scanNext(order, current, instanceId);
    if (next === current) return;
    scanState.current = next;
    soundEngine.playScannerBeep();
    setFeedbackMsg(null);
    commitState(next, false);
  }, [commitState, isLifting, isPaused, order]);

  const showTransientMessage = useCallback((msg: string) => {
    setFeedbackMsg(msg);
  }, []);

  const selectedInfo = useMemo(() => {
    if (!selectedItemId) return null;
    const specId = orderItemMap[selectedItemId];
    if (!specId) return null;
    const spec = getGrocerySpec(specId);
    const inBagItem = state.bags
      .flatMap((b) => b.items)
      .find((i) => i.instanceId === selectedItemId);
    const orientation: Orientation = inBagItem
      ? inBagItem.orientation
      : counterOrientations[selectedItemId] ?? 'upright';
    const canRotate = spec.allowedOrientations.length > 1;
    return { instanceId: selectedItemId, spec, orientation, canRotate, inBagItem };
  }, [selectedItemId, orderItemMap, state.bags, counterOrientations]);

  const findBestCellInBag = useCallback(
    (bag: BagInstance, instanceId: string, specId: string, orientation: Orientation) => {
      const bSpec = getBagSpec(bag.specId);
      const fp = getFootprint(specId, orientation);
      let fallbackCell: { col: number; row: number } | null = null;
      for (let row = 0; row <= bSpec.height - fp.height; row++) {
        for (let col = 0; col <= bSpec.width - fp.width; col++) {
          const check = checkPlacement(bag, {
            instanceId,
            specId,
            col,
            row,
            orientation,
          });
          if (check.canCommit && !check.wouldHaveArrangementIssue) {
            return { col, row, check };
          }
          if (check.canCommit && !fallbackCell) {
            fallbackCell = { col, row };
          }
        }
      }
      if (fallbackCell) {
        return {
          ...fallbackCell,
          check: checkPlacement(bag, {
            instanceId,
            specId,
            col: fallbackCell.col,
            row: fallbackCell.row,
            orientation,
          }),
        };
      }
      return null;
    },
    [],
  );

  const computeDragTargets = useCallback(
    (session: DragSession, curState: OrderPackingState, curBag: BagInstance): DragSession => {
      const bSpec = getBagSpec(curBag.specId);
      const fp = getFootprint(session.specId, session.orientation);

      // 1. Over a bag tab
      let hoverBagTabId: string | null = null;
      for (const bag of curState.bags) {
        const r = bagTabRectsRef.current[bag.bagInstanceId];
        if (!r) continue;
        if (
          session.clientX >= r.x &&
          session.clientX <= r.x + r.width &&
          session.clientY >= r.y &&
          session.clientY <= r.y + r.height
        ) {
          hoverBagTabId = bag.bagInstanceId;
          break;
        }
      }

      // 2. Over counter return tray
      let hoverCounter = false;
      const cr = counterRectRef.current;
      if (cr && session.source === 'bag') {
        if (
          session.clientX >= cr.x &&
          session.clientX <= cr.x + cr.width &&
          session.clientY >= cr.y - 8 &&
          session.clientY <= cr.y + cr.height
        ) {
          hoverCounter = true;
        }
      }

      // 3. Inside active bag grid
      let preview: ActiveDragPreview | null = null;
      const gr = gridRectRef.current;
      if (gr && !hoverBagTabId && !hoverCounter) {
        // Hit-test the finger near the bag, then center the item on that target.
        const margin = Math.min(18, cellSize * 0.3);
        if (session.clientX >= gr.x - margin && session.clientX <= gr.x + gr.width + margin
          && session.clientY >= gr.y - margin && session.clientY <= gr.y + gr.height + margin) {
          const useCol = snapAxis(session.clientX, gr.x, cellSize, bSpec.width, fp.width);
          const topRow = snapAxis(session.clientY, gr.y, cellSize, bSpec.height, fp.height);
          const useRow = bSpec.height - fp.height - topRow;

          if (session.preview?.col === useCol && session.preview.row === useRow
            && session.preview.orientation === session.orientation) {
            return { ...session, hoverBagTabId, hoverCounter };
          }
          const key = `${curBag.bagInstanceId}:${session.instanceId}:${session.orientation}:${useCol}:${useRow}`;
          const cached = dragPreviews.current.get(key);
          if (cached) return { ...session, hoverBagTabId, hoverCounter, preview: cached };
          const result = checkPlacement(curBag, {
            instanceId: session.instanceId,
            specId: session.specId,
            col: useCol,
            row: useRow,
            orientation: session.orientation,
          });
          preview = {
            instanceId: session.instanceId,
            specId: session.specId,
            orientation: session.orientation,
            col: useCol,
            row: useRow,
            result,
          };
          dragPreviews.current.set(key, preview);
        }
      }

      return { ...session, hoverBagTabId, hoverCounter, preview };
    },
    [cellSize],
  );

  // Refs to avoid stale closures during active PanResponder drags
  const liveRef = useRef({
    state,
    activeBag,
    dragSession,
    commitState,
    computeDragTargets,
    findBestCellInBag,
    showTransientMessage,
  });
  liveRef.current = {
    state,
    activeBag,
    dragSession,
    commitState,
    computeDragTargets,
    findBestCellInBag,
    showTransientMessage,
  };

  const handleStartDragFromCounter = useCallback(
    (instanceId: string, pageX: number, pageY: number, touchX: number, touchY: number, art: WindowRect | null) => {
      if (isLifting || isPaused || settings.tapToPlace) return;
      measureAllDropZones();
      const specId = orderItemMap[instanceId];
      if (!specId) return;
      const orientation = counterOrientations[instanceId] ?? 'upright';
      const fp = getFootprint(specId, orientation);
      const width = fp.width * cellSize;
      const height = fp.height * cellSize;
      const initialScale = Math.min(1, (art?.width ?? 48) / width, (art?.height ?? 36) / height);
      const artLeft = art ? art.x + (art.width - width * initialScale) / 2 : touchX - width * initialScale / 2;
      const artTop = art ? art.y + (art.height - height * initialScale) / 2 : touchY - height * initialScale / 2;

      setSelectedItemId(instanceId);
      setFeedbackMsg(null);
      soundEngine.playPickup();

      const session: DragSession = {
        instanceId,
        specId,
        source: 'counter',
        orientation,
        clientX: pageX,
        clientY: pageY,
        pointerOffsetX: Math.max(0, Math.min(width, (touchX - artLeft) / initialScale)),
        pointerOffsetY: Math.max(0, Math.min(height, (touchY - artTop) / initialScale)),
        initialScale, scale: initialScale, pickupX: pageX, pickupY: pageY,
        hoverBagTabId: null,
        hoverCounter: false,
        preview: null,
      };
      setDragSession(
        computeDragTargets(session, liveRef.current.state, liveRef.current.activeBag),
      );
    },
    [
      isLifting,
      isPaused,
      settings.tapToPlace,
      measureAllDropZones,
      orderItemMap,
      counterOrientations,
      cellSize,
      computeDragTargets,
    ],
  );

  const handleStartDragFromBag = useCallback(
    (
      item: PlacedItem,
      pageX: number,
      pageY: number,
      pointerOffsetX: number,
      pointerOffsetY: number,
    ) => {
      if (isLifting || isPaused || settings.tapToPlace) return;
      measureAllDropZones();

      setSelectedItemId(item.instanceId);
      setFeedbackMsg(null);
      soundEngine.playPickup();

      const session: DragSession = {
        instanceId: item.instanceId,
        specId: item.specId,
        source: 'bag',
        sourceBagId: liveRef.current.activeBag.bagInstanceId,
        originalPlaced: item,
        orientation: item.orientation,
        clientX: pageX,
        clientY: pageY,
        pointerOffsetX,
        pointerOffsetY,
        initialScale: 1, scale: 1, pickupX: pageX, pickupY: pageY,
        hoverBagTabId: null,
        hoverCounter: false,
        preview: null,
      };
      setDragSession(
        computeDragTargets(session, liveRef.current.state, liveRef.current.activeBag),
      );
    },
    [isLifting, isPaused, settings.tapToPlace, measureAllDropZones, computeDragTargets],
  );

  const updateDrag = useCallback((x: number, y: number) => {
    const previous = activeDragRef.current;
    if (!previous) return;
    const { state: st, activeBag: bag, computeDragTargets: calc } = liveRef.current;
    const travel = Math.hypot(x - previous.pickupX, y - previous.pickupY);
    const fraction = Math.min(1, travel / 120);
    const scale = previous.initialScale + (1 - previous.initialScale) * fraction * (2 - fraction);
    setDragSession(calc({ ...previous, clientX: x, clientY: y, scale }, st, bag));
  }, [setDragSession]);

  const handleMoveDrag = useCallback((x: number, y: number) => {
    if (!activeDragRef.current) return;
    pendingPointer.current.x = x;
    pendingPointer.current.y = y;
    if (dragFrame.current !== null) return;
    dragFrame.current = requestAnimationFrame(() => {
      dragFrame.current = null;
      updateDrag(pendingPointer.current.x, pendingPointer.current.y);
    });
  }, [updateDrag]);

  const handleEndDrag = useCallback((cancelled = false) => {
    if (!cancelled && dragFrame.current !== null) {
      updateDrag(pendingPointer.current.x, pendingPointer.current.y);
    }
    const prev = activeDragRef.current;
    setDragSession(null);
    if (!prev || cancelled) return;
    const {
      state: curState,
      activeBag: curBag,
      commitState: commit,
      findBestCellInBag: findBest,
      showTransientMessage: showMsg,
    } = liveRef.current;
    const stillAtSource = prev.source === 'counter'
      ? curState.counterItemIds.includes(prev.instanceId)
      : curState.bags.some((bag) => bag.bagInstanceId === prev.sourceBagId
        && bag.items.some((item) => item.instanceId === prev.instanceId));
    if (!stillAtSource) return;
    const spec = getGrocerySpec(prev.specId);

    // Case A: Returned to Counter Tray
    if (prev.hoverCounter && prev.source === 'bag') {
      const nextBags = curState.bags.map((b) =>
        b.bagInstanceId === prev.sourceBagId
          ? { ...b, items: b.items.filter((i) => i.instanceId !== prev.instanceId) }
          : b,
      );
      soundEngine.playPlace('soft');
      commit({
        ...curState,
        counterItemIds: [...new Set([...curState.counterItemIds, prev.instanceId])],
        bags: nextBags,
      });
      return;
    }

    // Case B: Dropped onto a Bag Tab
    if (prev.hoverBagTabId) {
      const targetBag = curState.bags.find((b) => b.bagInstanceId === prev.hoverBagTabId);
      if (targetBag) {
        if (prev.source === 'bag' && prev.sourceBagId === targetBag.bagInstanceId) {
          return;
        }
        const fit = findBest(targetBag, prev.instanceId, prev.specId, prev.orientation);
        if (!fit) {
          soundEngine.playInvalid();
          showMsg(`No open space in ${getBagSpec(targetBag.specId).shortName}.`);
          return;
        }
        const placed: PlacedItem = {
          instanceId: prev.instanceId,
          specId: prev.specId,
          col: fit.col,
          row: fit.row,
          orientation: prev.orientation,
        };
        const nextCounter = curState.counterItemIds.filter((id) => id !== prev.instanceId);
        const nextBags = curState.bags.map((b) => {
          if (b.bagInstanceId === targetBag.bagInstanceId) {
            return {
              ...b,
              items: [...b.items.filter((i) => i.instanceId !== prev.instanceId), placed],
            };
          }
          return { ...b, items: b.items.filter((i) => i.instanceId !== prev.instanceId) };
        });
        soundEngine.playPlace(spec.soundType);
        setLastSettledId(prev.instanceId);
        scheduleTimeout(() => setLastSettledId(null), 280);
        commit({
          ...curState,
          counterItemIds: nextCounter,
          bags: nextBags,
          activeBagId: targetBag.bagInstanceId,
        });
        if (fit.check.arrangementWarnings.length > 0) {
          showMsg(fit.check.arrangementWarnings[0].message);
        }
        return;
      }
    }

    // Case C: Dropped onto Active Bag Grid
    if (prev.preview) {
      if (!prev.preview.result.canCommit) {
        soundEngine.playInvalid();
        setRejectedItemId(prev.instanceId);
        scheduleTimeout(() => setRejectedItemId(null), 250);
        showMsg(
          prev.preview.result.immediateBlocker?.message ?? 'Cannot place item there.',
        );
        return;
      }

      const placed: PlacedItem = {
        instanceId: prev.instanceId,
        specId: prev.specId,
        col: prev.preview.col,
        row: prev.preview.row,
        orientation: prev.orientation,
      };
      const nextCounter = curState.counterItemIds.filter((id) => id !== prev.instanceId);
      const nextBags = curState.bags.map((b) => {
        if (b.bagInstanceId === curBag.bagInstanceId) {
          return {
            ...b,
            items: [...b.items.filter((i) => i.instanceId !== prev.instanceId), placed],
          };
        }
        return { ...b, items: b.items.filter((i) => i.instanceId !== prev.instanceId) };
      });

      soundEngine.playPlace(spec.soundType);
      setLastSettledId(prev.instanceId);
      scheduleTimeout(() => setLastSettledId(null), 280);
      commit({
        ...curState,
        counterItemIds: nextCounter,
        bags: nextBags,
      });
      if (prev.preview.result.arrangementWarnings.length > 0) {
        showMsg(prev.preview.result.arrangementWarnings[0].message);
      } else {
        setFeedbackMsg(null);
      }
      return;
    }

  }, [scheduleTimeout, setDragSession, updateDrag]);

  const handleTapBagCell = (col: number, row: number) => {
    if (!selectedItemId || isLifting || isPaused) return;
    const specId = orderItemMap[selectedItemId];
    if (!specId) return;
    const spec = getGrocerySpec(specId);
    const inBag = state.bags.flatMap((b) => b.items).find((i) => i.instanceId === selectedItemId);
    const orientation = inBag
      ? inBag.orientation
      : counterOrientations[selectedItemId] ?? 'upright';
    const fp = getFootprint(specId, orientation);

    const targetCol = Math.min(col, Math.max(0, activeBagSpec.width - fp.width));
    const targetRow = Math.min(row, Math.max(0, activeBagSpec.height - fp.height));

    const check = checkPlacement(activeBag, {
      instanceId: selectedItemId,
      specId,
      col: targetCol,
      row: targetRow,
      orientation,
    });

    if (!check.canCommit) {
      soundEngine.playInvalid();
      showTransientMessage(check.immediateBlocker?.message ?? 'Cannot place item there.');
      return;
    }

    const placed: PlacedItem = {
      instanceId: selectedItemId,
      specId,
      col: targetCol,
      row: targetRow,
      orientation,
    };

    const nextCounter = state.counterItemIds.filter((id) => id !== selectedItemId);
    const nextBags = state.bags.map((b) =>
      b.bagInstanceId === activeBag.bagInstanceId
        ? { ...b, items: [...b.items.filter((i) => i.instanceId !== selectedItemId), placed] }
        : { ...b, items: b.items.filter((i) => i.instanceId !== selectedItemId) },
    );

    soundEngine.playPlace(spec.soundType);
    setLastSettledId(selectedItemId);
    scheduleTimeout(() => setLastSettledId(null), 280);
    commitState({
      ...state,
      counterItemIds: nextCounter,
      bags: nextBags,
    });
    if (check.arrangementWarnings.length > 0) {
      showTransientMessage(check.arrangementWarnings[0].message);
    } else {
      setFeedbackMsg(null);
    }
  };

  const handleRotate = () => {
    if (isLifting || isPaused || !selectedItemId) return;
    const specId = orderItemMap[selectedItemId];
    if (!specId) return;
    const spec = getGrocerySpec(specId);

    if (spec.allowedOrientations.length <= 1) {
      soundEngine.playInvalid();
      showTransientMessage(`Keep ${spec.name} upright.`);
      return;
    }

    const inBag = activeBag.items.find((i) => i.instanceId === selectedItemId);
    if (inBag) {
      const nextOrientation: Orientation =
        inBag.orientation === 'upright' ? 'rotated' : 'upright';
      const rotatedCandidate: PlacedItem = { ...inBag, orientation: nextOrientation };
      const check = checkPlacement(activeBag, rotatedCandidate);
      if (!check.canCommit) {
        soundEngine.playInvalid();
        setRejectedItemId(inBag.instanceId);
        scheduleTimeout(() => setRejectedItemId(null), 250);
        showTransientMessage(check.immediateBlocker?.message ?? 'No space to rotate here.');
        return;
      }
      soundEngine.playRotate();
      const nextBags = state.bags.map((b) =>
        b.bagInstanceId === activeBag.bagInstanceId
          ? {
              ...b,
              items: b.items.map((i) =>
                i.instanceId === inBag.instanceId ? rotatedCandidate : i,
              ),
            }
          : b,
      );
      commitState({ ...state, bags: nextBags });
      if (check.arrangementWarnings.length > 0) {
        showTransientMessage(check.arrangementWarnings[0].message);
      } else {
        setFeedbackMsg(null);
      }
      return;
    }

    const curr = counterOrientations[selectedItemId] ?? 'upright';
    const nextOrient: Orientation = curr === 'upright' ? 'rotated' : 'upright';
    soundEngine.playRotate();
    setCounterOrientations((prev) => ({ ...prev, [selectedItemId]: nextOrient }));
  };

  const handleReturnSelectedToCounter = () => {
    if (!selectedItemId || isLifting || isPaused) return;
    const inAnyBag = state.bags.some((b) =>
      b.items.some((i) => i.instanceId === selectedItemId),
    );
    if (!inAnyBag) return;
    soundEngine.playPlace('soft');
    commitState({
      ...state,
      counterItemIds: [...new Set([...state.counterItemIds, selectedItemId])],
      bags: state.bags.map((b) => ({
        ...b,
        items: b.items.filter((i) => i.instanceId !== selectedItemId),
      })),
    });
    setFeedbackMsg(null);
  };

  const handleUndo = () => {
    if (undoStack.length === 0 || isLifting || isPaused) return;
    const prev = { ...undoStack[undoStack.length - 1], scannedItemIds: scannedItems(state) };
    setUndoStack((s) => s.slice(0, -1));
    setState(prev);
    onStateCommit(prev);
    setFeedbackMsg(null);
    soundEngine.playPickup();
  };

  const handleAddBag = (specId: string) => {
    if (state.bags.length >= order.maxBagsAllowed) {
      soundEngine.playInvalid();
      showTransientMessage(`Max ${order.maxBagsAllowed} bags for this order.`);
      return;
    }
    const newId = `bag_${Date.now()}`;
    const next: OrderPackingState = {
      ...state,
      bags: [...state.bags, { bagInstanceId: newId, specId, items: [] }],
      activeBagId: newId,
    };
    soundEngine.playScannerBeep();
    setShowBagPicker(false);
    commitState(next);
  };

  const handleSwapEmptyBagSpec = (specId: string) => {
    if (activeBag.items.length > 0) return;
    soundEngine.playScannerBeep();
    setShowBagPicker(false);
    commitState({
      ...state,
      bags: state.bags.map((b) =>
        b.bagInstanceId === activeBag.bagInstanceId ? { ...b, specId } : b,
      ),
    });
  };

  const handleRemoveEmptyBag = (bagId: string) => {
    if (state.bags.length <= 1) return;
    const bag = state.bags.find((b) => b.bagInstanceId === bagId);
    if (!bag || bag.items.length > 0) return;
    const remaining = state.bags.filter((b) => b.bagInstanceId !== bagId);
    const nextActive =
      state.activeBagId === bagId ? remaining[0].bagInstanceId : state.activeBagId;
    commitState({ ...state, bags: remaining, activeBagId: nextActive });
  };

  const handleLiftBags = () => {
    if (isLifting || isPaused) return;
    if (!receipt.ready || !validation.canSubmit) {
      soundEngine.playInvalid();
      showTransientMessage(!receipt.ready ? 'Scan the remaining groceries on the belt.'
        : validation.primaryBlockingMessage ?? 'Fix packing issues before checkout.');
      return;
    }
    onOrderComplete(validation, state);
  };

  const handleHint = () => {
    if (isLifting || isPaused) return;
    setFeedbackMsg(null);
    setHintTarget(null);
    if (!receipt.ready && trayItems.length === 0) {
      showTransientMessage('Tap Scan to send the next grocery from the belt to the tray.');
      return;
    }

    const nonRemainingIssue = validation.issues.find((i) => i.kind !== 'items_remaining');
    if (nonRemainingIssue) {
      showTransientMessage(`Hint: ${nonRemainingIssue.message}`);
      return;
    }

    const sol = order.solutions[0];
    if (!sol) return;

    if (state.bags.length < sol.bagSpecIds.length) {
      const nextBagSpec = getBagSpec(sol.bagSpecIds[state.bags.length]);
      if (allowedBagSpecIds.length > 1) {
        setShowBagPicker(true);
      }
      if (order.id === 'order_03') {
        showTransientMessage(
          'Hint: 6 items need 2 Small bags (4 pts total) — tap "+ Small Paper Bag" below, or switch empty Bag 1 to Large (5 pts)!',
        );
      } else {
        showTransientMessage(
          `Hint: Tap + Add Bag to add a ${nextBagSpec.shortName} for the remaining items.`,
        );
      }
      return;
    }

    for (const p of sol.placements) {
      const targetBag = state.bags[p.bagIndex] ?? state.bags[0];
      if (!targetBag || targetBag.items.some((item) => item.specId === p.specId
        && item.col === p.col && item.row === p.row && item.orientation === p.orientation)) continue;

      const counterMatchId = trayItems.find(
        (cid) => orderItemMap[cid] === p.specId,
      );
      if (!counterMatchId) continue;

      const targetBagSpec = getBagSpec(targetBag.specId);
      const itemSpec = getGrocerySpec(p.specId);

      const candCheck = checkPlacement(targetBag, {
        instanceId: counterMatchId,
        specId: p.specId,
        col: p.col,
        row: p.row,
        orientation: p.orientation,
      });

      setSelectedItemId(counterMatchId);
      if (p.orientation === 'rotated') {
        setCounterOrientations((prev) => ({ ...prev, [counterMatchId]: 'rotated' }));
      }

      if (targetBag.bagInstanceId !== activeBag.bagInstanceId) {
        setState((s) => ({ ...s, activeBagId: targetBag.bagInstanceId }));
      }

      if (candCheck.canCommit) {
        setHintTarget({
          specId: p.specId,
          col: p.col,
          row: p.row,
          orientation: p.orientation,
        });
        scheduleTimeout(() => setHintTarget(null), 5000);
        showTransientMessage(
          `Hint: Put ${itemSpec.shortName}${p.orientation === 'rotated' ? ' (Rotated)' : ''} in the dashed blue spot of Bag ${p.bagIndex + 1} (${targetBagSpec.shortName}).`,
        );
      } else {
        showTransientMessage(
          `Hint: Pack ${itemSpec.shortName} into Bag ${p.bagIndex + 1} (${targetBagSpec.shortName}). Try rearranging stacked items if blocked.`,
        );
      }
      soundEngine.playScannerBeep();
      return;
    }

    if (validation.canSubmit) {
      showTransientMessage('Hint: Everything looks safe — review the bill!');
    }
  };

  const tutorialHint = useMemo(() => {
    if (!order.tutorialSteps || order.tutorialSteps.length === 0) return null;
    const packedCount = order.items.length - state.counterItemIds.length;
    if (packedCount === 0) return order.tutorialSteps[0];
    if (packedCount === 1) return order.tutorialSteps[1];
    if (packedCount < order.items.length) return order.tutorialSteps[2];
    if (validation.canSubmit) return 'Everything is packed safely. Review the bill.';
    return null;
  }, [order, state.counterItemIds.length, validation.canSubmit]);

  const activeBanner = useMemo(() => {
    if (dragSession?.preview) {
      if (
        !dragSession.preview.result.canCommit &&
        dragSession.preview.result.immediateBlocker
      ) {
        return {
          tone: 'error' as const,
          text: dragSession.preview.result.immediateBlocker.message,
        };
      }
      if (dragSession.preview.result.arrangementWarnings.length > 0) {
        return {
          tone: 'warn' as const,
          text: dragSession.preview.result.arrangementWarnings[0].message,
        };
      }
    }
    if (feedbackMsg) {
      return { tone: 'warn' as const, text: feedbackMsg };
    }
    if (!activeBagValidation.isValid && activeBagValidation.issues.length > 0) {
      return { tone: 'warn' as const, text: activeBagValidation.issues[0].message };
    }
    if (nextToScan && trayItems.length === 0 && !feedbackMsg) return { tone: 'info', text: 'Scan the grocery on the belt to start packing.' } as const;
    if (tutorialHint) {
      return { tone: 'info' as const, text: tutorialHint };
    }
    return null;
  }, [dragSession, feedbackMsg, activeBagValidation, tutorialHint, nextToScan, trayItems.length]);

  const counterOverflows = counterContentW > counterContainerW + 4;

  return (
    <View
      ref={rootRef}
      collapsable={false}
      onLayout={measureAllDropZones}
      style={styles.root}
    >
      {/* Top Order Ticket & HUD */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.headerTitleRow}>
            <Text style={styles.orderNumText}>
              {`ORDER ${order.number}`}
            </Text>
            <Text style={styles.headerDot}>·</Text>
            <Text style={styles.orderTitleText} numberOfLines={1}>
              {order.title}
            </Text>
          </View>
          <Text style={styles.masteryText} numberOfLines={1}>
            {formatPrice(receipt.total)} · Bags {formatPrice(receipt.fees)} / {formatPrice(receipt.target)}
          </Text>
        </View>

        <View style={styles.headerActions}>
            <Pressable
              onPress={handleHint}
              accessibilityLabel="Show hint"
              style={styles.hintBtn}
            >
              <Lightbulb size={15} color="#92400e" />
              <Text style={styles.hintBtnText}>Hint</Text>
            </Pressable>

          <Pressable
            onPress={() => onPauseToggle(true)}
            accessibilityLabel="Pause game"
            style={styles.pauseBtn}
          >
            <Pause size={16} color="#2b241c" />
          </Pressable>
        </View>
      </View>

      {/* Main Checkout Scene + Active Bag */}
      <CheckoutCounterScene>
        {/* Top contextual banner / inspection bar */}
        <View style={styles.bannerContainer}>
          {activeBanner ? (
            <View
              style={[
                styles.bannerBox,
                activeBanner.tone === 'error'
                  ? styles.bannerError
                  : activeBanner.tone === 'warn'
                  ? styles.bannerWarn
                  : styles.bannerInfo,
              ]}
            >
              {activeBanner.tone === 'info' ? (
                <Info size={16} color="#2f5d3a" />
              ) : (
                <AlertTriangle
                  size={16}
                  color={activeBanner.tone === 'error' ? '#991b1b' : '#78350f'}
                />
              )}
              <Text
                numberOfLines={2}
                style={[
                  styles.bannerText,
                  activeBanner.tone === 'error'
                    ? styles.bannerTextError
                    : activeBanner.tone === 'warn'
                    ? styles.bannerTextWarn
                    : styles.bannerTextInfo,
                ]}
              >
                {activeBanner.text}
              </Text>
            </View>
          ) : selectedInfo ? (
            <View style={styles.inspectBox}>
              <Text style={styles.inspectText} numberOfLines={2}>
                <Text style={styles.inspectBold}>{selectedInfo.spec.name}</Text>
                <Text style={styles.inspectMuted}>
                  {' '}
                  · {selectedInfo.spec.weight} lb · {selectedInfo.spec.ruleHint}
                </Text>
              </Text>
              {selectedInfo.inBagItem && (
                <Pressable
                  onPress={handleReturnSelectedToCounter}
                  style={styles.toCounterBtn}
                >
                  <Text style={styles.toCounterText}>To Counter</Text>
                </Pressable>
              )}
            </View>
          ) : (
            <View style={styles.ruleStrip}>
              <Text style={styles.ruleStripText} numberOfLines={1}>
                {order.ruleIntro ?? order.subtitle}
              </Text>
              <Text style={styles.ruleWeightText}>
                {activeBagValidation.totalWeight}/{activeBagSpec.maxWeight} lb
              </Text>
            </View>
          )}
        </View>

        {/* Center Bag Stage */}
        <Pressable
          onPress={() => setSelectedItemId(null)}
          onLayout={(e) => {
            const { width, height } = e.nativeEvent.layout;
            if (width > 0 && height > 0) {
              setStageSize((previous) => previous.width === width && previous.height === height ? previous : { width, height });
            }
          }}
          style={styles.stage}
        >
          <BagViewport
            bag={activeBag}
            validation={activeBagValidation}
            cellSize={cellSize}
            theme={activeTheme}
            storeName={storeName}
            decoration={bagDecoration}
            gridAssist={gridAssist}
            isLifting={isLifting}
            reducedMotion={settings.reducedMotion}
            isDraggingAny={dragSession !== null}
            draggingItemId={dragSession?.instanceId ?? null}
            selectedItemId={selectedItemId}
            dragPreview={dragSession?.preview ?? null}
            hintTarget={hintTarget}
            lastSettledId={lastSettledId}
            rejectedItemId={rejectedItemId}
            tapToPlaceMode={settings.tapToPlace}
            gridRef={gridRef}
            onGridLayout={measureAllDropZones}
            onStartDragFromBag={handleStartDragFromBag}
            onMoveDrag={handleMoveDrag}
            onEndDrag={handleEndDrag}
            onTapBagItem={(item) => {
              setSelectedItemId(item.instanceId);
              setFeedbackMsg(null);
            }}
            onTapBagCell={handleTapBagCell}
          />
        </Pressable>

        {/* Bag Tray: switch bags, add new bags, transfer items */}
        <View style={styles.bagTrayWrap}>
          {showBagPicker && (
            <View style={styles.bagPickerCard}>
              <View style={styles.bagPickerHeader}>
                <Text style={styles.bagPickerTitle}>Choose a Bag to Add</Text>
                <Pressable onPress={() => setShowBagPicker(false)}>
                  <Text style={styles.bagPickerClose}>Close</Text>
                </Pressable>
              </View>
              <View style={styles.bagPickerOptions}>
                {allowedBagSpecIds.map((bId) => {
                  const bSpec = getBagSpec(bId);
                  return (
                    <Pressable
                      key={bId}
                      onPress={() => handleAddBag(bId)}
                      style={styles.bagPickerOptionBtn}
                    >
                      <Text style={styles.bagPickerOptionText}>
                        + {bSpec.name} ({bSpec.width}×{bSpec.height} · {bSpec.maxWeight}lb ·{' '}
                        {bSpec.cost}pt)
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              {activeBag.items.length === 0 && allowedBagSpecIds.length > 1 && (
                <View style={styles.swapRow}>
                  <Text style={styles.swapLabel}>
                    Or switch empty Bag{' '}
                    {state.bags.findIndex((b) => b.bagInstanceId === activeBag.bagInstanceId) +
                      1}
                    :
                  </Text>
                  <View style={styles.swapButtons}>
                    {allowedBagSpecIds
                      .filter((bId) => bId !== activeBag.specId)
                      .map((bId) => {
                        const bSpec = getBagSpec(bId);
                        return (
                          <Pressable
                            key={`swap_${bId}`}
                            onPress={() => handleSwapEmptyBagSpec(bId)}
                            style={styles.swapBtn}
                          >
                            <Text style={styles.swapBtnText}>
                              Switch to {bSpec.shortName}
                            </Text>
                          </Pressable>
                        );
                      })}
                  </View>
                </View>
              )}
            </View>
          )}

          <View style={styles.bagTrayRow}>
            <ScrollView
              horizontal
              disableScrollViewPanResponder
            showsHorizontalScrollIndicator={false}
              style={styles.bagTabsScroll}
              contentContainerStyle={styles.bagTabsContent}
            >
              {state.bags.map((bag, idx) => {
                const bSpec = getBagSpec(bag.specId);
                const bVal = validation.bagResults[bag.bagInstanceId];
                const isActive = bag.bagInstanceId === activeBag.bagInstanceId;
                const isDropHover = dragSession?.hoverBagTabId === bag.bagInstanceId;

                return (
                  <View key={bag.bagInstanceId} style={styles.bagTabItemWrap}>
                    <Pressable
                      ref={(el) => {
                        bagTabRefs.current[bag.bagInstanceId] = el;
                      }}
                      collapsable={false}
                      onLayout={measureAllDropZones}
                      onPress={() => {
                        if (settings.tapToPlace && selectedInfo?.inBagItem && !isActive) {
                          const fit = findBestCellInBag(
                            bag,
                            selectedInfo.instanceId,
                            selectedInfo.spec.id,
                            selectedInfo.orientation,
                          );
                          if (!fit) {
                            soundEngine.playInvalid();
                            showTransientMessage(`No open space in ${bSpec.shortName}.`);
                            return;
                          }
                          const placed: PlacedItem = {
                            instanceId: selectedInfo.instanceId,
                            specId: selectedInfo.spec.id,
                            col: fit.col,
                            row: fit.row,
                            orientation: selectedInfo.orientation,
                          };
                          soundEngine.playPlace(selectedInfo.spec.soundType);
                          commitState({
                            ...state,
                            bags: state.bags.map((b) =>
                              b.bagInstanceId === bag.bagInstanceId
                                ? { ...b, items: [...b.items, placed] }
                                : {
                                    ...b,
                                    items: b.items.filter(
                                      (i) => i.instanceId !== selectedInfo.instanceId,
                                    ),
                                  },
                            ),
                            activeBagId: bag.bagInstanceId,
                          });
                          return;
                        }
                        setState((s) => ({ ...s, activeBagId: bag.bagInstanceId }));
                      }}
                      style={[
                        styles.bagTabBtn,
                        isDropHover
                          ? styles.bagTabHover
                          : isActive
                          ? styles.bagTabActive
                          : styles.bagTabInactive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.bagTabTitle,
                          isDropHover
                            ? styles.bagTabTitleHover
                            : isActive
                            ? styles.bagTabTitleActive
                            : styles.bagTabTitleInactive,
                        ]}
                      >
                        Bag {idx + 1}
                        {allowedBagSpecIds.length > 1 ? ` · ${bSpec.shortName}` : ''}
                      </Text>
                      <Text
                        style={[
                          styles.bagTabWeight,
                          isActive && !isDropHover && styles.bagTabWeightActive,
                        ]}
                      >
                        {bVal.totalWeight}/{bSpec.maxWeight}lb
                      </Text>
                      {!bVal.isValid && <AlertTriangle size={13} color="#f59e0b" />}
                    </Pressable>

                    {state.bags.length > 1 && bag.items.length === 0 && (
                      <Pressable
                        onPress={() => handleRemoveEmptyBag(bag.bagInstanceId)}
                        accessibilityLabel={`Remove empty Bag ${idx + 1}`}
                        style={styles.removeBagBtn}
                      >
                        <Trash2 size={14} color="#6e5d4b" />
                      </Pressable>
                    )}
                  </View>
                );
              })}
            </ScrollView>

            {state.bags.length < order.maxBagsAllowed && (
              <Pressable
                onPress={() => {
                  if (allowedBagSpecIds.length === 1) {
                    handleAddBag(allowedBagSpecIds[0]);
                  } else {
                    setShowBagPicker((v) => !v);
                  }
                }}
                style={styles.addBagBtn}
              >
                <Plus size={14} color="#1f472a" />
                <Text style={styles.addBagText}>Add Bag</Text>
              </Pressable>
            )}
          </View>
        </View>
      </CheckoutCounterScene>

      {/* Conveyor Belt & Counter Tray */}
      <CheckoutBelt item={nextToScan} scanned={scanned.size} total={order.items.length}
        disabled={isPaused || isLifting || dragSession !== null}
        reducedMotion={settings.reducedMotion} onScan={handleScan} />
      <View
        ref={counterZoneRef}
        collapsable={false}
        onLayout={(e) => {
          setCounterContainerW(e.nativeEvent.layout.width);
          measureAllDropZones();
        }}
        style={[
          styles.counterZone,
          dragSession?.hoverCounter && styles.counterZoneHover,
        ]}
      >
        {trayItems.length === 0 ? (
          <View style={styles.counterEmpty}>
            <CheckCircle2 size={16} color="#4a5d3f" />
            <Text style={styles.counterEmptyText}>
              {dragSession?.hoverCounter
                ? 'Release to return item to counter'
                : nextToScan ? 'Scan groceries to fill this tray.' : 'All groceries packed. Review the bill.'}
            </Text>
          </View>
        ) : (
          <ScrollView
            horizontal
            scrollEnabled={counterOverflows && dragSession === null}
            disableScrollViewPanResponder
            showsHorizontalScrollIndicator={false}
            onContentSizeChange={(w) => setCounterContentW(w)}
            contentContainerStyle={styles.counterScrollContent}
          >
            {trayItems.map((instanceId) => {
              const specId = orderItemMap[instanceId];
              const orient = counterOrientations[instanceId] ?? 'upright';
              return (
                <CounterItemTile
                  key={instanceId}
                  instanceId={instanceId}
                  specId={specId}
                  orientation={orient}
                  isSelected={selectedItemId === instanceId}
                  isDragged={dragSession?.instanceId === instanceId}
                  isLifting={isLifting}
                  isPaused={isPaused}
                  tapToPlaceMode={settings.tapToPlace}
                  counterOverflows={counterOverflows}
                  onSelect={() => {
                    setSelectedItemId(instanceId);
                    setFeedbackMsg(null);
                  }}
                  onStartDrag={(pageX, pageY, touchX, touchY, art) =>
                    handleStartDragFromCounter(instanceId, pageX, pageY, touchX, touchY, art)
                  }
                  onMoveDrag={handleMoveDrag}
                  onEndDrag={handleEndDrag}
                />
              );
            })}
          </ScrollView>
        )}
      </View>

      {/* Bottom Action Controls Bar */}
      <View style={styles.footer}>
        <View style={styles.footerTools}>
          <Pressable
            onPress={handleRotate}
            disabled={!selectedInfo?.canRotate || isLifting}
            accessibilityLabel="Rotate item"
            style={[
              styles.rotateBtn,
              selectedInfo?.canRotate ? styles.rotateBtnEnabled : styles.rotateBtnDisabled,
            ]}
          >
            <RotateCw
              size={16}
              color={selectedInfo?.canRotate ? '#1e40af' : '#9e8f7d'}
            />
            <Text
              style={[
                styles.rotateBtnText,
                selectedInfo?.canRotate
                  ? styles.rotateBtnTextEnabled
                  : styles.rotateBtnTextDisabled,
              ]}
            >
              Rotate
            </Text>
          </Pressable>

          <Pressable
            onPress={handleUndo}
            disabled={undoStack.length === 0 || isLifting}
            accessibilityLabel="Undo last move"
            style={[
              styles.iconToolBtn,
              undoStack.length > 0 ? styles.iconToolEnabled : styles.iconToolDisabled,
            ]}
          >
            <Undo2 size={16} color={undoStack.length > 0 ? '#2b241c' : '#a39684'} />
          </Pressable>

          <Pressable
            onPress={() => setGridAssist((g) => !g)}
            accessibilityLabel="Toggle grid assist"
            style={[
              styles.iconToolBtn,
              gridAssist ? styles.gridBtnActive : styles.iconToolEnabled,
            ]}
          >
            <Grid3X3 size={16} color={gridAssist ? '#ffffff' : '#2b241c'} />
          </Pressable>

          <Pressable
            onPress={() => setShowResetConfirm(true)}
            disabled={isLifting}
            accessibilityLabel="Reset order"
            style={[styles.iconToolBtn, styles.iconToolEnabled]}
          >
            <RotateCcw size={16} color="#2b241c" />
          </Pressable>
        </View>

        <Pressable
          onPress={handleLiftBags}
          disabled={isLifting}
          style={[
            styles.liftBtn,
            validation.canSubmit ? styles.liftBtnReady : styles.liftBtnBlocked,
          ]}
        >
          <Text
            style={[
              styles.liftBtnText,
              validation.canSubmit ? styles.liftBtnTextReady : styles.liftBtnTextBlocked,
            ]}
          >
            {isLifting ? 'Paid' : 'Review bill'}
          </Text>
        </Pressable>
      </View>

      {/* Floating Dragged Sprite */}
      {dragSession && (
        <Animated.View
          renderToHardwareTextureAndroid
          shouldRasterizeIOS
          pointerEvents="none"
          style={{
            position: 'absolute',
            zIndex: 90,
            left: 0,
            top: 0,
            width:
              getFootprint(dragSession.specId, dragSession.orientation).width * cellSize,
            height:
              getFootprint(dragSession.specId, dragSession.orientation).height * cellSize,
            transformOrigin: 'top left',
            transform: [...dragPosition.getTranslateTransform(), { scale: dragScale }],
          }}
        >
          <GroceryArt
            specId={dragSession.specId}
            orientation={dragSession.orientation}
            showShadow={true}
            isDragging={true}
          />
        </Animated.View>
      )}

      {/* Reset Confirmation Modal */}
      <Modal
        visible={showResetConfirm}
        transparent
        animationType="fade"
        onRequestClose={() => setShowResetConfirm(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Reset Order?</Text>
            <Text style={styles.modalDesc}>
              Return all groceries to the counter and clear saved progress for this order.
            </Text>
            <View style={styles.modalBtnRow}>
              <Pressable
                onPress={() => setShowResetConfirm(false)}
                style={styles.modalCancelBtn}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setShowResetConfirm(false);
                  onResetOrder();
                }}
                style={styles.modalDangerBtn}
              >
                <Text style={styles.modalDangerText}>Reset</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Pause Modal */}
      <Modal
        visible={isPaused}
        transparent
        animationType="fade"
        onRequestClose={() => onPauseToggle(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { gap: 10 }]}>
            <Text style={[styles.modalTitle, { textAlign: 'center' }]}>
              Checkout Paused
            </Text>
            <Pressable
              onPress={() => onPauseToggle(false)}
              style={styles.pausePrimaryBtn}
            >
              <Text style={styles.pausePrimaryText}>Resume</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                onPauseToggle(false);
                onResetOrder();
              }}
              style={styles.pauseSecondaryBtn}
            >
              <Text style={styles.pauseSecondaryText}>Restart Order</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                onPauseToggle(false);
                onOpenSettings();
              }}
              style={styles.pauseSecondaryBtn}
            >
              <Text style={styles.pauseSecondaryText}>Settings</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                onPauseToggle(false);
                onExitHome();
              }}
              style={styles.pauseExitBtn}
            >
              <Text style={styles.pauseExitText}>
                Main Menu
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
};

interface CounterItemTileProps {
  instanceId: string;
  specId: string;
  orientation: Orientation;
  isSelected: boolean;
  isDragged: boolean;
  isLifting: boolean;
  isPaused: boolean;
  tapToPlaceMode: boolean;
  counterOverflows: boolean;
  onSelect: () => void;
  onStartDrag: (pageX: number, pageY: number, touchX: number, touchY: number, art: WindowRect | null) => void;
  onMoveDrag: (pageX: number, pageY: number) => void;
  onEndDrag: (cancelled?: boolean) => void;
}

const CounterItemTile: React.FC<CounterItemTileProps> = ({
  specId,
  orientation,
  isSelected,
  isDragged,
  isLifting,
  isPaused,
  tapToPlaceMode,
  counterOverflows,
  onSelect,
  onStartDrag,
  onMoveDrag,
  onEndDrag,
}) => {
  const spec = getGrocerySpec(specId);

  const artRef = useRef<React.ComponentRef<typeof View> | null>(null);
  const touch = useRef({ x: 0, y: 0, art: null as WindowRect | null });
  const cbRef = useRef({
    isLifting,
    isPaused,
    tapToPlaceMode,
    counterOverflows,
    onSelect,
    onStartDrag,
    onMoveDrag,
    onEndDrag,
  });
  cbRef.current = {
    isLifting,
    isPaused,
    tapToPlaceMode,
    counterOverflows,
    onSelect,
    onStartDrag,
    onMoveDrag,
    onEndDrag,
  };

  const dragging = useRef(false);
  const enabled = !isLifting && !isPaused;

  return (
    <View accessible accessibilityRole="button" accessibilityLabel={spec.name}
      accessibilityState={{ selected: isSelected, disabled: !enabled }}
      onAccessibilityTap={onSelect}
      onStartShouldSetResponder={() => enabled}
      onResponderTerminationRequest={() => !dragging.current}
      onResponderGrant={(event) => {
        const { pageX, pageY } = event.nativeEvent;
        const pickup = { x: pageX, y: pageY, art: null as WindowRect | null };
        touch.current = pickup;
        dragging.current = false;
        artRef.current?.measure((_left, _top, width, height, x, y) => {
          if (width > 0 && height > 0) pickup.art = { x, y, width, height };
        });
      }}
      onResponderMove={(event) => {
        const cb = cbRef.current;
        if (cb.isPaused || cb.isLifting || cb.tapToPlaceMode) return;
        const { pageX, pageY } = event.nativeEvent;
        if (dragging.current) {
          cb.onMoveDrag(pageX, pageY);
          return;
        }
        const pickup = touch.current;
        const dx = Math.abs(pageX - pickup.x);
        const dy = Math.abs(pageY - pickup.y);
        if (dy >= 5 && (!cb.counterOverflows || dy >= dx * 0.8) || !cb.counterOverflows && dx >= 7) {
          dragging.current = true;
          cb.onStartDrag(pageX, pageY, pickup.x, pickup.y, pickup.art);
        }
      }}
      onResponderRelease={(event) => {
        const cb = cbRef.current;
        if (dragging.current) {
          dragging.current = false;
          cb.onMoveDrag(event.nativeEvent.pageX, event.nativeEvent.pageY);
          cb.onEndDrag();
        } else if (enabled) cb.onSelect();
      }}
      onResponderTerminate={() => {
        if (!dragging.current) return;
        dragging.current = false;
        cbRef.current.onEndDrag(true);
      }}
      style={[styles.counterTile, isSelected ? styles.counterTileSelected : styles.counterTileIdle]}>
      <View pointerEvents="none" style={{ opacity: isDragged ? 0 : 1 }}>
        <View ref={artRef} collapsable={false} style={styles.counterTileArt}>
          <GroceryArt specId={specId} orientation={orientation} showShadow={false} />
        </View>
        <View style={styles.counterTileMeta}>
          <Text style={styles.counterTileName}>{spec.shortName}</Text>
          <Text style={styles.counterTileWeight}>{spec.weight}lb</Text>
        </View>

        {spec.requiresInsulated && (
          <View style={styles.counterColdBadge}>
            <Snowflake size={10} color="#ffffff" />
          </View>
        )}
        {spec.allowedOrientations.length === 1 &&
          spec.footprints.upright.height > 1 && (
            <View style={styles.counterUprightBadge}>
              <ArrowUp size={10} color="#5c4d3c" />
            </View>
          )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#efe8da',
    position: 'relative',
  },
  header: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#fbf8f2',
    borderBottomWidth: 1,
    borderBottomColor: '#d6cbb8',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    zIndex: 20,
  },
  headerLeft: {
    flex: 1,
    minWidth: 0,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  orderNumText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#6e5d4b',
  },
  headerDot: {
    color: '#b8aa93',
  },
  orderTitleText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
    color: '#2b241c',
  },
  masteryText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2f5d3a',
    marginTop: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  hintBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#f59e0b',
  },
  hintBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#92400e',
  },
  pauseBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#f4efe4',
    borderWidth: 1,
    borderColor: '#d6cbb8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerContainer: {
    paddingHorizontal: 12,
    paddingTop: 5,
    height: 57,
    justifyContent: 'center',
    zIndex: 20,
  },
  bannerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  bannerError: {
    backgroundColor: '#fef2f2',
    borderColor: '#fca5a5',
  },
  bannerWarn: {
    backgroundColor: '#fffbeb',
    borderColor: '#fcd34d',
  },
  bannerInfo: {
    backgroundColor: '#fbf8f2',
    borderColor: '#d6cbb8',
  },
  bannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 16,
  },
  bannerTextError: {
    color: '#7f1d1d',
  },
  bannerTextWarn: {
    color: '#78350f',
  },
  bannerTextInfo: {
    color: '#2b241c',
  },
  inspectBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(251,248,242,0.95)',
    borderWidth: 1,
    borderColor: '#d6cbb8',
  },
  inspectText: {
    flex: 1,
    fontSize: 12,
  },
  inspectBold: {
    fontWeight: '700',
    color: '#2b241c',
  },
  inspectMuted: {
    color: '#6e5d4b',
  },
  toCounterBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#efe8d8',
  },
  toCounterText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2b241c',
  },
  ruleStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: 'rgba(251,248,242,0.88)',
    borderWidth: 1,
    borderColor: '#dfd5c3',
  },
  ruleStripText: {
    flex: 1,
    fontSize: 12,
    color: '#5c4d3c',
  },
  ruleWeightText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#5c4d3c',
    marginLeft: 8,
  },
  stage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  bagTrayWrap: {
    paddingHorizontal: 12,
    paddingBottom: 8,
    zIndex: 30,
    position: 'relative',
  },
  bagPickerCard: {
    position: 'absolute',
    bottom: '100%',
    marginBottom: 8,
    left: 12,
    right: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#fbf8f2',
    borderWidth: 1,
    borderColor: '#b9a88d',
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    gap: 8,
    zIndex: 40,
  },
  bagPickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bagPickerTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2b241c',
  },
  bagPickerClose: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6e5d4b',
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  bagPickerOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  bagPickerOptionBtn: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbbda4',
  },
  bagPickerOptionText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2b241c',
  },
  swapRow: {
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#e5dccb',
    gap: 6,
  },
  swapLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#6e5d4b',
  },
  swapButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  swapBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    backgroundColor: '#efe8d8',
  },
  swapBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2b241c',
  },
  bagTrayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bagTabsScroll: {
    flex: 1,
  },
  bagTabsContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 2,
  },
  bagTabItemWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  bagTabBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
  },
  bagTabActive: {
    backgroundColor: '#2b241c',
    borderColor: '#2b241c',
  },
  bagTabInactive: {
    backgroundColor: '#fbf8f2',
    borderColor: '#cbbda4',
  },
  bagTabHover: {
    backgroundColor: '#d1fae5',
    borderColor: '#047857',
  },
  bagTabTitle: {
    fontSize: 12,
    fontWeight: '600',
  },
  bagTabTitleActive: {
    color: '#ffffff',
  },
  bagTabTitleInactive: {
    color: '#2b241c',
  },
  bagTabTitleHover: {
    color: '#064e3b',
  },
  bagTabWeight: {
    fontSize: 11,
    color: '#6e5d4b',
  },
  bagTabWeightActive: {
    color: '#d6d3d1',
  },
  removeBagBtn: {
    marginLeft: 2,
    padding: 6,
    borderRadius: 6,
  },
  addBagBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2f5d3a',
    backgroundColor: '#eaf4ed',
  },
  addBagText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1f472a',
  },
  counterZone: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    backgroundColor: '#dcd4c4',
    borderBottomWidth: 1,
    borderBottomColor: '#bfb49f',
  },
  counterZoneHover: {
    backgroundColor: '#fef3c7',
    borderColor: '#d97706',
  },
  counterEmpty: {
    height: 61,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  counterEmptyText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#4a5d3f',
  },
  counterScrollContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 61,
  },
  counterTile: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
    minWidth: 78,
    height: 61,
  },
  counterTileSelected: {
    backgroundColor: '#fffdf8',
    borderColor: '#1e40af',
    borderWidth: 2,
  },
  counterTileIdle: {
    backgroundColor: '#fbf8f2',
    borderColor: '#c8b99e',
  },
  counterTileArt: {
    width: 48,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  counterTileMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  counterTileName: {
    fontSize: 10,
    fontWeight: '700',
    color: '#2b241c',
  },
  counterTileWeight: {
    fontSize: 10,
    fontWeight: '600',
    color: '#6e5d4b',
  },
  counterColdBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    padding: 2,
    borderRadius: 999,
    backgroundColor: '#0369a1',
  },
  counterUprightBadge: {
    position: 'absolute',
    top: 4,
    left: 4,
    opacity: 0.7,
  },
  footer: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#fbf8f2',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    zIndex: 20,
  },
  footerTools: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rotateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  rotateBtnEnabled: {
    backgroundColor: '#ebf4ff',
    borderColor: '#2b6cb0',
  },
  rotateBtnDisabled: {
    backgroundColor: '#f4efe4',
    borderColor: '#dfd5c3',
  },
  rotateBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  rotateBtnTextEnabled: {
    color: '#1e40af',
  },
  rotateBtnTextDisabled: {
    color: '#9e8f7d',
  },
  iconToolBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconToolEnabled: {
    backgroundColor: '#ffffff',
    borderColor: '#c8b99e',
  },
  iconToolDisabled: {
    backgroundColor: '#f4efe4',
    borderColor: '#dfd5c3',
  },
  gridBtnActive: {
    backgroundColor: '#2b241c',
    borderColor: '#2b241c',
  },
  liftBtn: {
    flex: 1,
    maxWidth: 156,
    paddingVertical: 11,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  liftBtnReady: {
    backgroundColor: '#2f5d3a',
  },
  liftBtnBlocked: {
    backgroundColor: '#d9d0be',
    borderWidth: 1,
    borderColor: '#c2b59f',
  },
  liftBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  liftBtnTextReady: {
    color: '#ffffff',
  },
  liftBtnTextBlocked: {
    color: '#5c4d3c',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.48)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 320,
    borderRadius: 16,
    backgroundColor: '#fbf8f2',
    borderWidth: 1,
    borderColor: '#d6cbb8',
    padding: 20,
    gap: 14,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#2b241c',
  },
  modalDesc: {
    fontSize: 12,
    color: '#5c4d3c',
    lineHeight: 17,
  },
  modalBtnRow: {
    flexDirection: 'row',
    gap: 8,
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#c8b99e',
    backgroundColor: '#ffffff',
    alignItems: 'center',
  },
  modalCancelText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2b241c',
  },
  modalDangerBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#b91c1c',
    alignItems: 'center',
  },
  modalDangerText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#ffffff',
  },
  pausePrimaryBtn: {
    width: '100%',
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#2f5d3a',
    alignItems: 'center',
  },
  pausePrimaryText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#ffffff',
  },
  pauseSecondaryBtn: {
    width: '100%',
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#c8b99e',
    alignItems: 'center',
  },
  pauseSecondaryText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2b241c',
  },
  pauseExitBtn: {
    width: '100%',
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#f4efe4',
    alignItems: 'center',
  },
  pauseExitText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#5c4d3c',
  },
});
