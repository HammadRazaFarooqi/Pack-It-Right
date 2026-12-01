import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { AlertTriangle, Check, Snowflake, X } from 'lucide-react-native';
import type { BagDecoration } from '../domain/customization';
import { getBagSpec, getGrocerySpec } from '../domain/catalog';
import {
  BagInstance,
  BagValidationResult,
  CosmeticBagTheme,
  Orientation,
  PlacedItem,
  PlacementPreviewResult,
} from '../domain/types';
import { getFootprint } from '../domain/validator';
import { BagBackLayer, BagFrontLayer } from './art/BagArt';
import { GroceryArt } from './art/GroceryArt';

export interface ActiveDragPreview {
  instanceId: string;
  specId: string;
  orientation: Orientation;
  col: number;
  row: number;
  result: PlacementPreviewResult;
}

export interface HintTarget {
  specId: string;
  col: number;
  row: number;
  orientation: Orientation;
}

interface BagViewportProps {
  bag: BagInstance;
  validation: BagValidationResult;
  cellSize: number;
  theme: CosmeticBagTheme;
  storeName: string;
  decoration: BagDecoration;
  gridAssist: boolean;
  isLifting: boolean;
  reducedMotion?: boolean;
  isDraggingAny: boolean;
  draggingItemId: string | null;
  selectedItemId: string | null;
  dragPreview: ActiveDragPreview | null;
  hintTarget?: HintTarget | null;
  lastSettledId: string | null;
  rejectedItemId: string | null;
  tapToPlaceMode: boolean;
  gridRef: React.RefObject<React.ComponentRef<typeof View> | null>;
  onGridLayout?: () => void;
  onStartDragFromBag: (
    item: PlacedItem,
    pageX: number,
    pageY: number,
    pointerOffsetX: number,
    pointerOffsetY: number,
  ) => void;
  onMoveDrag: (pageX: number, pageY: number) => void;
  onEndDrag: (cancelled?: boolean) => void;
  onTapBagItem: (item: PlacedItem) => void;
  onTapBagCell: (col: number, row: number) => void;
}

export const BagViewport: React.FC<BagViewportProps> = ({
  bag,
  validation,
  cellSize,
  theme,
  storeName,
  decoration,
  gridAssist,
  isLifting,
  reducedMotion = false,
  isDraggingAny,
  draggingItemId,
  selectedItemId,
  dragPreview,
  hintTarget,
  lastSettledId,
  rejectedItemId,
  tapToPlaceMode,
  gridRef,
  onGridLayout,
  onStartDragFromBag,
  onMoveDrag,
  onEndDrag,
  onTapBagItem,
  onTapBagCell,
}) => {
  const spec = getBagSpec(bag.specId);
  const gridWidthPx = spec.width * cellSize;
  const gridHeightPx = spec.height * cellSize;
  const padX = 24;
  const padTop = 34;
  const padBottom = 18;
  const totalW = gridWidthPx + padX * 2;
  const totalH = gridHeightPx + padTop + padBottom;

  const liftAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (isLifting && !reducedMotion) {
      liftAnim.setValue(0);
      Animated.timing(liftAnim, {
        toValue: 1,
        duration: 620,
        useNativeDriver: true,
      }).start();
    } else {
      liftAnim.setValue(0);
    }
  }, [isLifting, reducedMotion, liftAnim]);

  const tapCellRef = useRef(onTapBagCell);
  tapCellRef.current = onTapBagCell;
  const tapCell = React.useCallback((col: number, row: number) => tapCellRef.current(col, row), []);

  const showGridLines =
    gridAssist || isDraggingAny || selectedItemId !== null;

  const translateY = liftAnim.interpolate({
    inputRange: [0, 0.35, 1],
    outputRange: [0, 2, -26],
  });
  const liftScale = liftAnim.interpolate({
    inputRange: [0, 0.4, 1],
    outputRange: [1, 1, 1.03],
  });

  return (
    <Animated.View
      style={[
        styles.root,
        {
          width: totalW,
          height: totalH,
          transform: [{ translateY }, { scale: liftScale }],
        },
      ]}
    >
      {/* Layer 1: Bag Back, Gussets, Interior Floor */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <BagBackLayer
          decoration={decoration}
          spec={spec}
          gridWidthPx={gridWidthPx}
          gridHeightPx={gridHeightPx}
          theme={theme}
          isLifting={isLifting}
          totalWeight={validation.totalWeight}
        />
      </View>

      {/* Layer 2: Interactive Interior Grid Container */}
      <View
        ref={gridRef}
        collapsable={false}
        onLayout={onGridLayout}
        style={{
          position: 'absolute',
          left: padX,
          top: padTop,
          width: gridWidthPx,
          height: gridHeightPx,
        }}
      >
        {showGridLines && !isLifting && (
          <PackingGrid columns={spec.width} rows={spec.height} cellSize={cellSize} onTap={tapCell} />
        )}

        {/* Drag Candidate Footprint Ghost Sprite */}
        {dragPreview && !isLifting && (
          <CandidatePreviewBox
            preview={dragPreview}
            bagHeight={spec.height}
            cellSize={cellSize}
          />
        )}

        {/* Hint Target Overlay */}
        {hintTarget && !dragPreview && !isLifting && (
          <HintTargetBox
            hint={hintTarget}
            bagHeight={spec.height}
            cellSize={cellSize}
          />
        )}

        {/* Layer 3: Placed Groceries */}
        {bag.items.map((item) => {
          const itemSpec = getGrocerySpec(item.specId);
          const fp = getFootprint(item.specId, item.orientation);
          const isBeingDragged = draggingItemId === item.instanceId;
          const isSelected = selectedItemId === item.instanceId;
          const status = validation.itemStatuses[item.instanceId];
          const hasIssue = Boolean(status && status.issues.length > 0);
          const isSettling = lastSettledId === item.instanceId;
          const isRejected = rejectedItemId === item.instanceId;

          const left = item.col * cellSize;
          const top = (spec.height - (item.row + fp.height)) * cellSize;
          const width = fp.width * cellSize;
          const height = fp.height * cellSize;

          return (
            <PlacedItemView
              key={item.instanceId}
              item={item}
              requiresInsulated={Boolean(itemSpec.requiresInsulated)}
              left={left}
              top={top}
              width={width}
              height={height}
              zIndex={isSelected ? 20 : 10 + item.row}
              isBeingDragged={isBeingDragged}
              isSelected={isSelected}
              hasIssue={hasIssue}
              gridAssist={gridAssist}
              isLifting={isLifting}
              isSettling={isSettling}
              isRejected={isRejected}
              reducedMotion={reducedMotion}
              tapToPlaceMode={tapToPlaceMode}
              onStartDrag={(pageX, pageY, offX, offY) =>
                onStartDragFromBag(item, pageX, pageY, offX, offY)
              }
              onMoveDrag={onMoveDrag}
              onEndDrag={onEndDrag}
              onTap={() => onTapBagItem(item)}
            />
          );
        })}
      </View>

      {/* Layer 4: Bag Front Flap */}
      <View style={[StyleSheet.absoluteFill, { zIndex: 30 }]} pointerEvents="none">
        <BagFrontLayer
          decoration={decoration}
          storeName={storeName}
          spec={spec}
          gridWidthPx={gridWidthPx}
          gridHeightPx={gridHeightPx}
          theme={theme}
          isLifting={isLifting}
          totalWeight={validation.totalWeight}
        />
      </View>
    </Animated.View>
  );
};

interface PackingGridProps {
  columns: number;
  rows: number;
  cellSize: number;
  onTap: (col: number, row: number) => void;
}

const PackingGrid = React.memo(function PackingGrid({ columns, rows, cellSize, onTap }: PackingGridProps) {
  return (
    <View style={StyleSheet.absoluteFill}>
      {Array.from({ length: rows }, (_, index) => {
        const row = rows - 1 - index;
        return (
          <View key={row} style={styles.gridRow}>
            {Array.from({ length: columns }, (__, col) => (
              <Pressable key={col}
                accessibilityLabel={`Bag cell column ${col + 1} row ${row + 1}`}
                onPress={() => onTap(col, row)}
                style={[styles.gridCell, { width: cellSize, height: cellSize }]} />
            ))}
          </View>
        );
      })}
    </View>
  );
});

interface PlacedItemViewProps {
  item: PlacedItem;
  requiresInsulated: boolean;
  left: number;
  top: number;
  width: number;
  height: number;
  zIndex: number;
  isBeingDragged: boolean;
  isSelected: boolean;
  hasIssue: boolean;
  gridAssist: boolean;
  isLifting: boolean;
  isSettling: boolean;
  isRejected: boolean;
  reducedMotion: boolean;
  tapToPlaceMode: boolean;
  onStartDrag: (pageX: number, pageY: number, offX: number, offY: number) => void;
  onMoveDrag: (pageX: number, pageY: number) => void;
  onEndDrag: (cancelled?: boolean) => void;
  onTap: () => void;
}

const PlacedItemView: React.FC<PlacedItemViewProps> = ({
  item,
  requiresInsulated,
  left,
  top,
  width,
  height,
  zIndex,
  isBeingDragged,
  isSelected,
  hasIssue,
  gridAssist,
  isLifting,
  isSettling,
  isRejected,
  reducedMotion,
  tapToPlaceMode,
  onStartDrag,
  onMoveDrag,
  onEndDrag,
  onTap,
}) => {
  const settleScale = useRef(new Animated.Value(1)).current;
  const rejectShake = useRef(new Animated.Value(0)).current;

  const gestureRef = useRef({
    startX: 0,
    startY: 0,
    locationX: width / 2,
    locationY: height / 2,
    dragging: false,
  });

  const callbacksRef = useRef({
    isLifting,
    tapToPlaceMode,
    width,
    height,
    onStartDrag,
    onMoveDrag,
    onEndDrag,
    onTap,
  });
  callbacksRef.current = {
    isLifting,
    tapToPlaceMode,
    width,
    height,
    onStartDrag,
    onMoveDrag,
    onEndDrag,
    onTap,
  };

  useEffect(() => {
    if (isSettling && !reducedMotion) {
      settleScale.setValue(0.94);
      Animated.spring(settleScale, {
        toValue: 1,
        friction: 5,
        tension: 160,
        useNativeDriver: true,
      }).start();
    }
  }, [isSettling, reducedMotion, settleScale]);

  useEffect(() => {
    if (isRejected && !reducedMotion) {
      rejectShake.setValue(0);
      Animated.sequence([
        Animated.timing(rejectShake, { toValue: -6, duration: 55, useNativeDriver: true }),
        Animated.timing(rejectShake, { toValue: 6, duration: 55, useNativeDriver: true }),
        Animated.timing(rejectShake, { toValue: -4, duration: 55, useNativeDriver: true }),
        Animated.timing(rejectShake, { toValue: 0, duration: 55, useNativeDriver: true }),
      ]).start();
    }
  }, [isRejected, reducedMotion, rejectShake]);

  return (
    <Animated.View
      onStartShouldSetResponder={() => !callbacksRef.current.isLifting}
      onResponderTerminationRequest={() => !gestureRef.current.dragging}
      onResponderGrant={(e) => {
        const { pageX, pageY, locationX, locationY } = e.nativeEvent;
        gestureRef.current = {
          startX: pageX,
          startY: pageY,
          locationX: Math.max(0, Math.min(callbacksRef.current.width, locationX)),
          locationY: Math.max(0, Math.min(callbacksRef.current.height, locationY)),
          dragging: false,
        };
      }}
      onResponderMove={(e) => {
        const cb = callbacksRef.current;
        if (cb.isLifting || cb.tapToPlaceMode) return;
        const { pageX, pageY } = e.nativeEvent;
        const dx = pageX - gestureRef.current.startX;
        const dy = pageY - gestureRef.current.startY;
        if (!gestureRef.current.dragging && Math.hypot(dx, dy) > 6) {
          gestureRef.current.dragging = true;
          cb.onStartDrag(
            pageX,
            pageY,
            gestureRef.current.locationX,
            gestureRef.current.locationY,
          );
        } else if (gestureRef.current.dragging) {
          cb.onMoveDrag(pageX, pageY);
        }
      }}
      onResponderRelease={(event) => {
        const cb = callbacksRef.current;
        if (cb.isLifting) return;
        if (gestureRef.current.dragging) {
          gestureRef.current.dragging = false;
          cb.onMoveDrag(event.nativeEvent.pageX, event.nativeEvent.pageY);
          cb.onEndDrag();
        } else {
          cb.onTap();
        }
      }}
      onResponderTerminate={() => {
        if (gestureRef.current.dragging) {
          gestureRef.current.dragging = false;
          callbacksRef.current.onEndDrag(true);
        }
      }}
      style={{
        position: 'absolute',
        left,
        top,
        width,
        height,
        zIndex,
        opacity: isBeingDragged ? 0 : 1,
        transform: [{ scale: settleScale }, { translateX: rejectShake }],
      }}
    >
      {(isSelected || hasIssue || gridAssist) && !isLifting && (
        <View
          pointerEvents="none"
          style={[
            styles.itemOutline,
            hasIssue
              ? styles.itemOutlineIssue
              : isSelected
              ? styles.itemOutlineSelected
              : styles.itemOutlineGrid,
          ]}
        />
      )}

      <View style={styles.artWrap} pointerEvents="none">
        <GroceryArt
          specId={item.specId}
          orientation={item.orientation}
          showShadow={true}
        />
      </View>

      {hasIssue && !isLifting && (
        <View style={styles.issueBadge} pointerEvents="none">
          <AlertTriangle size={12} color="#fffbeb" />
        </View>
      )}

      {requiresInsulated && !hasIssue && !isLifting && (
        <View style={styles.coldBadge} pointerEvents="none">
          <Snowflake size={10} color="#ffffff" />
        </View>
      )}
    </Animated.View>
  );
};

const CandidatePreviewBox: React.FC<{
  preview: ActiveDragPreview;
  bagHeight: number;
  cellSize: number;
}> = ({ preview, bagHeight, cellSize }) => {
  const fp = getFootprint(preview.specId, preview.orientation);
  const left = preview.col * cellSize;
  const top = (bagHeight - (preview.row + fp.height)) * cellSize;
  const width = fp.width * cellSize;
  const height = fp.height * cellSize;

  const isBlocked = !preview.result.canCommit;
  const hasWarn = preview.result.wouldHaveArrangementIssue;

  const borderColor = isBlocked ? '#b91c1c' : hasWarn ? '#b45309' : '#047857';
  const bgColor = isBlocked
    ? 'rgba(220,38,38,0.2)'
    : hasWarn
    ? 'rgba(251,191,36,0.2)'
    : 'rgba(16,185,129,0.2)';

  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left,
        top,
        width,
        height,
        zIndex: 25,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <View
        style={{
          width: '100%',
          height: '100%',
          borderRadius: 6,
          borderWidth: 2,
          borderStyle: 'dashed',
          borderColor,
          backgroundColor: bgColor,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View
          style={{
            padding: 4,
            borderRadius: 999,
            backgroundColor: borderColor,
          }}
        >
          {isBlocked ? (
            <X size={14} color="#ffffff" />
          ) : hasWarn ? (
            <AlertTriangle size={14} color="#ffffff" />
          ) : (
            <Check size={14} color="#ffffff" />
          )}
        </View>
      </View>
    </View>
  );
};

const HintTargetBox: React.FC<{
  hint: HintTarget;
  bagHeight: number;
  cellSize: number;
}> = ({ hint, bagHeight, cellSize }) => {
  const spec = getGrocerySpec(hint.specId);
  const fp = getFootprint(hint.specId, hint.orientation);
  const left = hint.col * cellSize;
  const top = (bagHeight - (hint.row + fp.height)) * cellSize;
  const width = fp.width * cellSize;
  const height = fp.height * cellSize;

  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left,
        top,
        width,
        height,
        zIndex: 25,
        padding: 2,
      }}
    >
      <View style={styles.hintBox}>
        <Text style={styles.hintLabel} numberOfLines={2}>
          {spec.shortName}
          {hint.orientation === 'rotated' ? ' (Rotated)' : ''}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    alignSelf: 'center',
    position: 'relative',
  },
  gridRow: { flexDirection: 'row' },
  gridCell: { borderColor: 'rgba(79,54,27,0.22)', borderWidth: StyleSheet.hairlineWidth },
  artWrap: {
    width: '100%',
    height: '100%',
    padding: 2,
  },
  itemOutline: {
    position: 'absolute',
    top: 2,
    left: 2,
    right: 2,
    bottom: 2,
    borderRadius: 6,
  },
  itemOutlineIssue: {
    borderWidth: 2,
    borderColor: '#b45309',
    backgroundColor: 'rgba(251,191,36,0.16)',
  },
  itemOutlineSelected: {
    borderWidth: 2,
    borderColor: '#1e40af',
    backgroundColor: 'rgba(59,130,246,0.12)',
  },
  itemOutlineGrid: {
    borderWidth: 1,
    borderColor: 'rgba(79,54,27,0.32)',
  },
  issueBadge: {
    position: 'absolute',
    top: -7,
    right: -5,
    zIndex: 30,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: '#78350f',
    borderWidth: 1,
    borderColor: '#fcd34d',
  },
  coldBadge: {
    position: 'absolute',
    top: 2,
    left: 2,
    zIndex: 20,
    padding: 2,
    borderRadius: 4,
    backgroundColor: 'rgba(7,89,133,0.9)',
  },
  hintBox: {
    width: '100%',
    height: '100%',
    borderRadius: 8,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#1d4ed8',
    backgroundColor: 'rgba(59,130,246,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  hintLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#172554',
    backgroundColor: 'rgba(255,255,255,0.92)',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
    textAlign: 'center',
  },
});
