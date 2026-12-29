import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, StyleSheet, Text, View } from 'react-native';
import type { Order } from '../domain/endless';
import { ITEMS } from '../domain/items';
import type { Item, ItemId } from '../domain/items';
import { HINTS_PER_ORDER } from '../domain/progress';
import type { OrderSave, PlayerProgress } from '../domain/progress';
import { check, hintFor, isFree, landing, size, takeOut } from '../domain/rules';
import type { Check, Placed } from '../domain/rules';
import type { RewardResult } from '../services/ads';
import { soundEngine } from '../services/feedback';
import { Backdrops, BeltItem, Goal, WeightBar } from './GameParts';
import { Art, Chunky, Coin, Copy, FONT, INK, native, Sheet, Stage, Title } from './Kit';
import type { StageSize } from './Kit';
import { Moving } from './Moving';
import { bagColors, openBag } from './art/bagArt';
import type { BagColors } from './art/bagArt';
import { CELL, DRIP, drawBroken, drawDino, drawItem, FROST } from './art/itemArt';
import { person, star } from './art/peopleArt';
import { pageOf, shopFor } from './art/shops';

type Phase = 'intro' | 'play' | 'lift' | 'safe' | 'broken' | 'late';
/** What the hint is showing: put this item there, or take it out. It stays until the player has done it. */
interface Tip { spot: Placed; out: boolean }
interface Play {
  phase: Phase; placed: Placed[]; hist: Placed[][]; rot: Record<number, boolean>;
  used: number; fails: number; hints: number; say: string; touched: boolean;
  /** The item that just fell, and how far. */
  fresh: { i: number; drop: number } | null;
  ghost: Placed | null;
  tip: Tip | null;
  /** Item index under the finger, or chosen in tap-to-place. */
  drag: { i: number; rot: boolean } | null;
  picked: number | null;
  fail: { title: string; text: string; canFix: boolean } | null;
  /** Out of hints: a video can add one. */
  offer: 'ask' | 'loading' | 'none' | null;
}
interface Grab { i: number; from?: Placed; rot: boolean; moved: boolean; before: Placed[]; x: number; y: number }

const FLOOR = 600;

interface Props {
  order: Order;
  save: OrderSave | null;
  progress: PlayerProgress;
  paused: boolean;
  onPause: (paused: boolean) => void;
  onWatchVideo: () => Promise<RewardResult>;
  onSave: (save: OrderSave) => void;
  onWin: (fails: number) => void;
  onHome: () => void;
  onSettings: () => void;
}

export function GameScreen({ order, save, progress, paused, onPause, onWatchVideo, onSave, onWin, onHome, onSettings }: Props) {
  const lv = order.level, bags = lv.bags ?? 1, still = progress.settings.reducedMotion;
  const shop = shopFor(pageOf(order.number));
  const colors = useMemo(() => bagColors(progress.activeTheme, progress.bagDecoration), [progress.activeTheme, progress.bagDecoration]);

  const begin = (phase: Phase, from: OrderSave | null, fails = 0, hints = HINTS_PER_ORDER): Play => ({
    phase, placed: from?.placed ?? [], hist: [], rot: from?.rot ?? {}, used: from?.used ?? 0, fails: from?.fails ?? fails, hints: from?.hints ?? hints,
    say: phase === 'intro' ? 'Hello!' : lv.say, touched: !!from?.placed.length, fresh: null, ghost: null, tip: null, drag: null, picked: null, fail: null, offer: null,
  });
  const [play, setPlay] = useState<Play>(() => begin(save ? 'play' : 'intro', save));
  // Touch events arrive faster than renders, so handlers read and write this copy.
  const now = useRef(play);
  const set = (patch: Partial<Play>) => { now.current = { ...now.current, ...patch }; setPlay(now.current); };
  const keep = (patch: Partial<Play> = {}) => {
    const { placed, rot, used, fails, hints } = { ...now.current, ...patch };
    onSave({ number: order.number, items: lv.items, placed, rot, used, fails, hints });
  };

  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (action: () => void, ms: number) => { timers.current.push(setTimeout(action, ms)); };
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const [lift] = useState(() => new Animated.Value(0));
  const [finger] = useState(() => new Animated.ValueXY());

  // ---- where things are ----
  const top = FLOOR - lv.rows * CELL;
  const bagX = (bag: number) => bags === 2 ? [38, 228][bag] : 195 - lv.cols * CELL / 2;
  const slots = useMemo(() => beltSlots(lv.items), [lv.items]);
  const root = useRef<React.ComponentRef<typeof View>>(null);
  const origin = useRef({ x: 0, y: 0 });
  const stage = useRef<StageSize>({ k: 1, left: 0, side: 0, below: 0 });
  const allIn = (placed = now.current.placed) => placed.length === lv.items.length;
  const left = () => (lv.moves ?? Infinity) - now.current.used;

  const react = () => {
    const { placed } = now.current, r = check(lv, placed), name = (i: number) => ITEMS[lv.items[i]].name;
    set({ say: r.crushed.length ? `${name(r.crushed[0])}: too heavy!`
      : r.hot.length ? 'Hot coffee is melting it!'
      : r.stuck.length ? 'The egg has no room to grow!'
      : r.soapy.length ? 'Eww, soap on my food!'
      : r.heavy.length ? 'That bag is too heavy!'
      : allIn() && r.warm.length ? 'It is not touching any ice!'
      : !allIn() || !r.wish ? lv.say : 'Looks good. Lift it!' });
  };

  const outOfMoves = () => {
    if (left() > 0 || allIn()) return;
    set({ phase: 'late' });
    keep({ placed: [], rot: {}, used: 0 });
    later(() => set({ fail: { title: 'Missed the bus!', text: 'You ran out of moves.', canFix: false } }), 500);
  };

  const drop = (spot: Placed, before: Placed[], fromY: number) => {
    const { placed, hist, used } = now.current;
    const y = FLOOR - (spot.row + size(lv.items[spot.i], spot.rot).h) * CELL;
    set({ hist: [...hist, before], placed: [...placed, spot], used: used + 1, picked: null, ghost: null, fresh: { i: spot.i, drop: Math.max(20, y - fromY) } });
    soundEngine.playPlace();
    react();
    keep();
    afterChange();
    outOfMoves();
  };

  // ---- touch ----
  const grab = useRef<Grab | null>(null);
  const point = (pageX: number, pageY: number) => ({ x: (pageX - origin.current.x - stage.current.left) / stage.current.k, y: (pageY - origin.current.y) / stage.current.k });
  const itemAt = (x: number, y: number) => {
    const { placed } = now.current;
    const packed = placed.find((p) => {
      const s = size(lv.items[p.i], p.rot), px = bagX(p.bag) + p.col * CELL, py = FLOOR - (p.row + s.h) * CELL;
      return x >= px && x < px + s.w * CELL && y >= py && y < py + s.h * CELL;
    });
    if (packed) return { i: packed.i, from: packed };
    const i = y > 658 && y < 742 ? slots.findIndex((s) => x >= s.x - 3 && x <= s.x + s.w + 3) : -1;
    return i >= 0 && !placed.some((p) => p.i === i) ? { i, from: undefined } : null;
  };
  const bagAt = (x: number, y: number) => {
    if (y > 640 || y < top - 40) return -1;
    return Array.from({ length: bags }, (_, b) => b).findIndex((b) => x > bagX(b) - 14 && x < bagX(b) + lv.cols * CELL + 14);
  };

  const target = (d: Grab): Placed | null => {
    const s = size(lv.items[d.i], d.rot), cx = d.x + s.w * CELL / 2, bottom = d.y + s.h * CELL;
    if (bottom > 662 || bottom < top - 150 + s.h * CELL || s.w > lv.cols) return null;
    const bag = bags === 2 && cx > 195 ? 1 : 0, x = bagX(bag);
    if (cx < x - 50 || cx > x + lv.cols * CELL + 50) return null;
    const col = Math.max(0, Math.min(lv.cols - s.w, Math.round((d.x - x) / CELL)));
    return { i: d.i, bag, col, rot: d.rot, row: landing(lv, now.current.placed, d.i, bag, col, d.rot) };
  };
  const hold = (d: Grab, x: number, y: number) => { // the item floats just above the finger
    const s = size(lv.items[d.i], d.rot);
    d.x = x - s.w * CELL / 2;
    d.y = y - s.h * CELL - 6;
    finger.setValue({ x: d.x, y: d.y });
  };

  const tap = (d: Grab) => {
    const id = lv.items[d.i], item = ITEMS[id], quick = progress.settings.tapToPlace;
    const turning = !!item.turns && !d.from && (!quick || now.current.picked === d.i);
    if (turning) {
      set({ rot: { ...now.current.rot, [d.i]: !now.current.rot[d.i] }, touched: true, ghost: null });
      soundEngine.playRotate();
      keep();
      return;
    }
    if (quick) {
      set({ picked: now.current.picked === d.i ? null : d.i, ghost: null, touched: true });
      soundEngine.playPickup();
    }
    set({ say: quick && item.turns && !d.from ? 'Tap it again to turn it.' : fact(id, item) });
  };
  const tapBag = (bag: number, x: number) => {
    const { picked, placed, rot } = now.current;
    if (picked === null) return;
    const from = placed.find((p) => p.i === picked), turned = from ? from.rot : !!rot[picked], s = size(lv.items[picked], turned);
    const rest = placed.filter((p) => p !== from), col = Math.max(0, Math.min(lv.cols - s.w, Math.round((x - bagX(bag)) / CELL - s.w / 2)));
    const row = s.w > lv.cols ? -1 : landing(lv, rest, picked, bag, col, turned);
    if (row < 0) { soundEngine.playInvalid(); set({ say: 'No room there.' }); return; }
    if (from && from.bag === bag && from.col === col && from.row === row) { set({ picked: null }); return; }
    now.current = { ...now.current, placed: rest };
    drop({ i: picked, bag, col, row, rot: turned }, placed, top - 90);
  };

  const finish = (cancelled: boolean) => {
    const d = grab.current;
    grab.current = null;
    if (!d) return;
    if (!d.moved) { if (!cancelled) tap(d); return; }
    const spot = cancelled ? null : target(d);
    set({ drag: null, ghost: null });
    if (spot && spot.row >= 0) {
      const { from } = d;
      if (from && spot.bag === from.bag && spot.col === from.col && spot.row === from.row) { set({ placed: d.before }); react(); return; }
      drop(spot, d.before, d.y);
    } else if (spot || cancelled) {
      set({ placed: d.before });
      if (spot) { soundEngine.playInvalid(); set({ say: 'No room there.' }); }
    } else if (d.from) { // dropped outside the bag: it goes back to the belt
      set({ hist: [...now.current.hist, d.before], rot: { ...now.current.rot, [d.i]: d.rot }, say: lv.say });
      keep();
      afterChange();
    }
  };

  const touch = {
    start: (pageX: number, pageY: number) => {
      const s = now.current;
      if (s.phase !== 'play' || s.offer || paused || grab.current) return false;
      const { x, y } = point(pageX, pageY), bag = bagAt(x, y);
      if (s.picked !== null && bag >= 0) { tapBag(bag, x); return false; }
      const hit = itemAt(x, y);
      if (!hit) return false;
      if (hit.from && !isFree(lv, s.placed, hit.from)) { soundEngine.playInvalid(); set({ say: 'Something is on top of it.' }); return false; }
      if (hit.from && left() <= 0) { soundEngine.playInvalid(); set({ say: 'No moves left. Lift it!' }); return false; }
      grab.current = { ...hit, rot: hit.from ? hit.from.rot : !!s.rot[hit.i], moved: false, before: s.placed, x, y };
      return true;
    },
    move: (x0: number, y0: number, dx: number, dy: number) => {
      const d = grab.current;
      if (!d) return;
      if (!d.moved) {
        if (Math.hypot(dx, dy) / stage.current.k < 7) return;
        d.moved = true;
        soundEngine.playPickup();
        const { placed } = now.current;
        const { x, y } = point(x0 + dx, y0 + dy);
        hold(d, x, y);
        set({ touched: true, fresh: null, picked: null, drag: { i: d.i, rot: d.rot }, placed: d.from ? placed.filter((p) => p !== d.from) : placed });
      }
      const { x, y } = point(x0 + dx, y0 + dy);
      hold(d, x, y);
      const spot = target(d), was = now.current.ghost;
      if (!was !== !spot || (spot && was && (was.col !== spot.col || was.bag !== spot.bag || was.row !== spot.row))) set({ ghost: spot });
    },
    end: () => finish(false),
    cancel: () => finish(true),
  };
  const live = useRef(touch);
  live.current = touch;
  const [responder] = useState(() => PanResponder.create({
    onStartShouldSetPanResponder: ({ nativeEvent }) => live.current.start(nativeEvent.pageX, nativeEvent.pageY),
    onPanResponderMove: (_, g) => live.current.move(g.x0, g.y0, g.dx, g.dy),
    onPanResponderRelease: () => live.current.end(),
    onPanResponderTerminate: () => live.current.cancel(),
    onPanResponderTerminationRequest: () => false,
    onShouldBlockNativeResponder: () => true,
  }));
  // Leaving the game mid-drag puts the item back.
  useEffect(() => { if (paused) live.current.cancel(); }, [paused]);

  // ---- buttons ----
  const undo = () => {
    const s = now.current;
    if (s.phase !== 'play' || s.drag || !s.hist.length) return;
    if (left() <= 0) { soundEngine.playInvalid(); set({ say: 'No moves left. Lift it!' }); return; }
    set({ placed: s.hist[s.hist.length - 1], hist: s.hist.slice(0, -1), fresh: null, ghost: null, picked: null });
    soundEngine.playRotate();
    react();
    keep();
    afterChange();
  };
  const showTip = (tip: Tip) => {
    const name = ITEMS[lv.items[tip.spot.i]].name.toLowerCase(), { rot } = now.current;
    set({ tip, picked: null, fresh: null, ghost: null, touched: true, rot: tip.out ? rot : { ...rot, [tip.spot.i]: tip.spot.rot },
      say: tip.out ? `Take the ${name} out first.` : `Put the ${name} here.` });
  };
  const nextTip = (): Tip | null => {
    const { placed } = now.current, r = check(lv, placed);
    const put = r.crushed.length || r.soapy.length || r.hot.length || r.stuck.length ? undefined : hintFor(lv, order.answer, placed);
    const spot = put ?? takeOut(lv, order.answer, placed);
    return spot ? { spot, out: !put } : null;
  };
  // Taking something out is half a hint: the next step follows by itself until an item is shown its place.
  const afterChange = () => {
    const { tip } = now.current;
    if (!tip) return;
    set({ tip: null });
    if (!tip.out) return;
    later(() => {
      const s = now.current;
      if (s.phase !== 'play' || s.drag || s.tip || (allIn() && check(lv, s.placed).ok)) return;
      const next = nextTip();
      if (next) showTip(next);
    }, 350);
  };
  const hint = () => {
    const s = now.current;
    if (s.phase !== 'play' || s.drag) return;
    if (s.tip) { showTip({ ...s.tip }); return; }
    if (allIn() && check(lv, s.placed).ok) { set({ say: 'It is ready. Press LIFT!' }); return; }
    const next = nextTip();
    if (!next) return;
    if (left() < lv.items.length - s.placed.length + Number(next.out)) { soundEngine.playInvalid(); set({ say: 'Too few moves left. Pause and start over.' }); return; }
    if (s.hints < 1) { soundEngine.playPickup(); set({ offer: 'ask', picked: null }); return; }
    set({ hints: s.hints - 1 });
    showTip(next);
    soundEngine.playRotate();
    keep();
  };

  const watchForHint = async () => {
    if (now.current.offer === 'loading') return;
    set({ offer: 'loading' });
    const result = await onWatchVideo();
    if (result !== 'earned') { set({ offer: result === 'closed' ? null : 'none' }); return; }
    set({ offer: null, hints: now.current.hints + 1, say: 'You got a hint! Tap the bulb.' });
    soundEngine.playRotate();
    keep();
  };

  const liftBag = () => {
    if (now.current.phase !== 'play' || now.current.drag) return;
    if (!allIn()) { soundEngine.playInvalid(); set({ say: 'Pack everything first!' }); return; }
    const r = check(lv, now.current.placed);
    set({ phase: 'lift', fresh: null, ghost: null, tip: null, picked: null, say: 'Here we go...' });
    soundEngine.playLift();
    if (still) lift.setValue(1);
    else Animated.timing(lift, { toValue: 1, duration: 1500, easing: Easing.linear, useNativeDriver: native }).start();
    later(() => {
      if (r.ok) {
        set({ phase: 'safe', say: lv.thanks });
        soundEngine.playWin();
        later(() => onWin(now.current.fails), 750);
        return;
      }
      const canFix = left() > 0;
      set({ phase: 'broken', fails: now.current.fails + 1, say: lv.oops });
      keep(canFix ? {} : { placed: [], rot: {}, used: 0 });
      soundEngine.playCrack();
      later(() => set({ fail: { ...whatWentWrong(r, lv, (i) => lv.items[i]), canFix } }), 1300);
    }, still ? 900 : 1500);
  };
  const restart = (fails: number, hints: number) => {
    lift.setValue(0);
    now.current = begin('play', null, fails, hints);
    setPlay(now.current);
    keep();
    onPause(false);
  };
  const afterFail = () => {
    const s = now.current;
    if (!s.fail) return;
    if (!s.fail.canFix) { restart(s.fails, s.hints); return; }
    lift.setValue(0);
    onPause(false);
    set({ phase: 'play', fail: null });
    react();
  };

  // ---- drawing ----
  const s = play, res = check(lv, s.placed), bad = !res.safe || s.phase === 'broken';
  const mood = s.phase === 'safe' ? 'happy' : bad || s.phase === 'lift' || s.phase === 'late' ? 'worry' : 'calm';
  const movesLeft = (lv.moves ?? 0) - s.used, full = allIn(s.placed);
  const goals = goalsFor(lv.items, lv.wish, s.placed, res);
  return (
    <View ref={root} style={{ flex: 1 }} {...responder.panHandlers} testID="game"
      onLayout={() => root.current?.measure((_x, _y, _w, _h, pageX, pageY) => { origin.current = { x: pageX ?? 0, y: pageY ?? 0 }; })}>
      <Stage color={shop.wall}>{(area) => {
        stage.current = area;
        return (
          <>
            <Backdrops shop={shop} size={area}>
              <Moving still={still || !!save} ms={700} easing={Easing.out(Easing.quad)} path={{ x: [-260, -170, -90, -30, 0], y: [0, -12, 0, -10, 0] }}
                style={{ position: 'absolute', left: -6, top: 72 }}>
                <Art xml={person(lv.who, mood)} box="-40 -40 210 500" w={210} h={500} />
              </Moving>
            </Backdrops>

            {Array.from({ length: bags }, (_, bag) => (
              <Bag key={bag} x={bagX(bag)} y={top} bag={bag} play={s} res={res} level={lv} colors={colors} lift={lift} still={still} />
            ))}

            {lv.items.map((id, i) => (
              <BeltItem key={i} id={id} slot={slots[i]} rot={!!s.rot[i]} gone={s.placed.some((p) => p.i === i) || s.drag?.i === i}
                hot={s.picked === i || s.tip?.spot.i === i} weight={!!lv.limit} />
            ))}

            <View pointerEvents="none" style={styles.row}>
              {lv.limit
                ? <>
                  <WeightBar kg={res.kg[0]} limit={lv.limit} narrow={!!lv.moves} />
                  {!!lv.moves && <Copy size={15} color="#5b3108">{movesLeft} moves</Copy>}
                  {bags === 2 && <WeightBar kg={res.kg[1]} limit={lv.limit} narrow={!!lv.moves} />}
                </>
                : !!lv.moves && <Copy size={18} color="#5b3108" style={{ flex: 1, textAlign: 'center' }}>{movesLeft} {movesLeft === 1 ? 'move' : 'moves'} left</Copy>}
            </View>

            <View style={styles.hud} pointerEvents="box-none">
              <Chunky tone="white" edge={shop.edge} height={48} radius={16} style={{ width: 48 }} a11y="Pause" testID="pause"
                onPress={() => { if (s.phase === 'play' || s.phase === 'intro') onPause(true); }}>
                <Art xml={`<rect x="2" y="1" width="6" height="18" rx="3" fill="${shop.deep}"/><rect x="12" y="1" width="6" height="18" rx="3" fill="${shop.deep}"/>`} box="0 0 20 20" w={20} h={20} />
              </Chunky>
              <View style={[styles.title, { backgroundColor: shop.deep }]}><Title size={25} style={{ lineHeight: 30 }}>Order {order.number}</Title></View>
              <CoinPill coins={progress.coins} edge={shop.edge} />
            </View>

            <View pointerEvents="none" accessibilityLiveRegion="polite" style={[styles.bubble, { borderColor: shop.shelf }]}>
              <Text testID="say" maxFontSizeMultiplier={1.1} style={styles.say}>{s.say}</Text>
            </View>
            {s.phase !== 'intro' && s.phase !== 'safe' && <View pointerEvents="none" style={styles.goals}>
              {goals.map((goal) => <Goal key={goal.text} {...goal} color={shop.deep} />)}
            </View>}

            <View style={styles.tools} pointerEvents="box-none">
              <Chunky tone="white" height={66} radius={21} style={{ width: 66, opacity: s.hist.length ? 1 : 0.55 }} a11y="Undo" onPress={undo} testID="undo">
                <Art xml={UNDO} box="0 0 34 34" w={34} h={34} />
              </Chunky>
              <View style={{ width: 66 }}>
                <Chunky tone="gold" height={66} radius={21} a11y={s.hints ? `Hint, ${s.hints} left` : 'Watch a video for a hint'} onPress={hint} testID="hint">
                  <Art xml={BULB} box="0 0 34 38" w={34} h={38} />
                </Chunky>
                <View pointerEvents="none" style={styles.badge}>{s.hints
                  ? <Text allowFontScaling={false} style={styles.badgeText}>{s.hints}</Text>
                  : <Art xml={VIDEO} box="0 0 14 14" w={14} h={14} />}</View>
              </View>
              <Chunky tone={full ? 'go' : 'off'} label="LIFT!" size={36} height={66} style={{ flex: 1 }} onPress={liftBag} testID="lift" />
            </View>

            {order.number === 1 && !s.touched && s.phase === 'play' && !still && slots[1] && (
              <Moving still={false} loop ms={2200} path={{ at: [0, 0.15, 0.7, 0.85, 1], x: [0, 0, bagX(0) + 31 - slots[1].x - slots[1].w / 2, bagX(0) + 31 - slots[1].x - slots[1].w / 2, bagX(0) + 31 - slots[1].x - slots[1].w / 2], y: [0, 0, -190, -190, -190], opacity: [1, 1, 1, 1, 0] }}
                style={{ position: 'absolute', left: slots[1].x + slots[1].w / 2 - 15, top: 700 }}>
                <Art xml={HAND} box="-4 -6 52 68" w={52} h={68} />
              </Moving>
            )}

            {s.tip && s.phase === 'play' && !s.drag && s.picked === null && !paused && (
              <TipDemo key={`${s.tip.out}.${s.tip.spot.i}.${s.tip.spot.bag}.${s.tip.spot.col}.${s.tip.spot.row}`} tip={s.tip} id={lv.items[s.tip.spot.i]}
                slot={slots[s.tip.spot.i]} bagLeft={bagX(s.tip.spot.bag)} bagTop={top} still={still} />
            )}

            {s.drag && <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, transform: finger.getTranslateTransform() }}>
              <ItemArt id={lv.items[s.drag.i]} rot={s.drag.rot} xml={drawItem(lv.items[s.drag.i], s.drag.rot)} />
            </Animated.View>}

            {s.phase === 'intro' && !paused && (
              <Sheet size={area} still={still} height={262}>
                <Title size={34} color={INK} style={{ textAlign: 'left' }}>{lv.name}</Title>
                <Copy size={19} style={{ flex: 1, marginTop: 6, fontFamily: FONT.bold }}>{lv.story}</Copy>
                <Chunky label="Start packing" testID="begin" onPress={() => { set({ phase: 'play', say: lv.say }); soundEngine.playPickup(); }} />
              </Sheet>
            )}
            {s.fail && (
              <Sheet size={area} still={still} height={224}>
                <Title size={38} color="#c22a20">{s.fail.title}</Title>
                <Copy style={{ textAlign: 'center', flex: 1, marginTop: 6, fontFamily: FONT.bold }}>{s.fail.text}</Copy>
                <Chunky label={s.fail.canFix ? 'Fix it' : 'Start over'} onPress={afterFail} testID="fix" />
              </Sheet>
            )}
            {s.offer && !paused && (
              <>
                <View style={[styles.dim, { left: -area.side, right: -area.side, bottom: -area.below }]} />
                <Sheet size={area} still={still} height={292} style={{ gap: 12 }}>
                  <Title size={34} color={INK}>{s.offer === 'none' ? 'No video right now' : 'Need a hint?'}</Title>
                  <Copy style={{ textAlign: 'center', flex: 1, fontFamily: FONT.bold }}>{s.offer === 'none' ? 'Check your internet, then try again.' : 'Watch a short video to get 1 more hint.'}</Copy>
                  <Chunky label={s.offer === 'loading' ? 'Opening...' : s.offer === 'none' ? 'Try again' : 'Watch video'} disabled={s.offer === 'loading'} onPress={() => void watchForHint()} testID="watch" />
                  <Chunky tone="gold" font="black" size={19} height={54} radius={20} label="No, thanks" disabled={s.offer === 'loading'} onPress={() => set({ offer: null })} testID="no-video" />
                </Sheet>
              </>
            )}
            {paused && (s.phase === 'play' || s.phase === 'intro') && (
              <>
                <View style={[styles.dim, { left: -area.side, right: -area.side, bottom: -area.below }]} />
                <Sheet size={area} still={still} height={356} style={{ gap: 12 }}>
                  <Title size={34} color={INK}>Taking a break</Title>
                  <Chunky label="Keep playing" onPress={() => onPause(false)} testID="resume" />
                  <Chunky tone="gold" font="black" size={19} height={54} radius={20} label="Start this order over" onPress={() => restart(0, HINTS_PER_ORDER)} testID="restart" />
                  <View style={{ flexDirection: 'row', gap: 12 }}>
                    <Chunky tone="gold" font="black" size={19} height={54} radius={20} label="Settings" onPress={onSettings} style={{ flex: 1 }} />
                    <Chunky tone="gold" font="black" size={19} height={54} radius={20} label="Home" onPress={onHome} style={{ flex: 1 }} testID="home" />
                  </View>
                </Sheet>
              </>
            )}
          </>
        );
      }}</Stage>
    </View>
  );
}

/** Belt cards. Wide items get a wider card when the belt is crowded. */
function beltSlots(items: ItemId[]) {
  const n = items.length, gap = n > 6 ? 4 : 8, room = n > 6 ? 374 : 358;
  const share = items.map<number>((id) => n > 5 && ITEMS[id].w === 2 ? 1.6 : 1);
  const unit = Math.min(70, (room - gap * (n - 1)) / share.reduce((a, b) => a + b)), widths = share.map((k) => Math.min(76, unit * k));
  let x = 195 - (widths.reduce((a, b) => a + b) + gap * (n - 1)) / 2;
  return widths.map((w) => { const slot = { x, w }; x += w + gap; return slot; });
}

function fact(id: ItemId, item: Item): string {
  if (item.frozen) return `${item.name}: must touch an ice pack.`;
  if (item.cold) return 'Ice pack: keeps ice cream cold.';
  if (item.hot) return 'Coffee: hot! It melts ice cream.';
  if (item.grows) return 'Magic egg: needs an empty space above.';
  if (id === 'balloon') return 'Balloon: makes a bag 3 lighter.';
  if (id === 'soap') return 'Soap: keep it away from food.';
  return item.holds ? `${item.name}: weighs ${item.kg}, can carry ${item.holds}.` : `${item.name}: nothing on top!`;
}

function whatWentWrong(r: Check, { name, wish }: Order['level'], idOf: (i: number) => ItemId) {
  if (r.heavy.length) return { title: 'The bag ripped!', text: 'It was carrying too much weight.' };
  if (r.crushed.length) {
    const id = idOf(r.crushed[0]);
    return { title: id === 'eggs' ? 'Crack!' : 'Squish!', text: `The ${ITEMS[id].name.toLowerCase()} got crushed. Put lighter things on top.` };
  }
  if (r.hot.length) return { title: 'It melted!', text: 'Hot coffee touched something frozen. Move them apart.' };
  if (r.warm.length) return { title: 'It melted!', text: 'Every frozen treat must touch an ice pack.' };
  if (r.stuck.length) return { title: 'No room!', text: 'The dinosaur needs an empty space above its egg.' };
  if (r.soapy.length) return { title: 'Yuck!', text: 'Soap touched the food. Put a sponge between them.' };
  const names = (wish?.beside ?? (wish?.top ? [wish.top] : [])).map((id) => ITEMS[id].name.toLowerCase());
  return { title: 'Not quite!', text: wish?.top ? `${name} wants the ${names[0]} on top, with nothing above it.` : `${name} wants the ${names.join(' and ')} touching.` };
}

function goalsFor(items: ItemId[], wish: Order['level']['wish'], placed: Placed[], res: Check) {
  const first = (key: 'frozen' | 'grows') => items.find((id) => ITEMS[id][key]);
  const packed = (key: 'frozen' | 'grows') => placed.filter((p) => ITEMS[items[p.i]][key]).length === items.filter((id) => ITEMS[id][key]).length;
  const frozen = first('frozen'), list: { ids: ItemId[]; text: string; done: boolean }[] = [];
  if (wish) list.push({ ids: wish.beside ?? [wish.top], text: wish.top ? 'on top' : 'together', done: res.wish });
  if (frozen) list.push({ ids: [frozen, 'ice'], text: 'stay cold', done: packed('frozen') && !res.warm.length && !res.hot.length });
  if (first('grows')) list.push({ ids: ['dino'], text: 'space above', done: packed('grows') && !res.stuck.length });
  return list;
}

/** Item art with room around it for a dinosaur, a splash or a dashed box. */
function ItemArt({ id, rot, xml }: { id: ItemId; rot: boolean; xml: string }) {
  const { w, h } = size(id, rot), W = w * CELL + 48, H = h * CELL + 94;
  return <Art xml={xml} box={`-24 -70 ${W} ${H}`} w={W} h={H} style={{ position: 'absolute', left: -24, top: -70 }} />;
}

function Bag({ x, y, bag, play: { phase, placed, fresh, ghost, tip }, res, level, colors, lift, still }: {
  x: number; y: number; bag: number; play: Play; res: Check; level: Order['level']; colors: BagColors; lift: Animated.Value; still: boolean;
}) {
  const w = level.cols * CELL, h = level.rows * CELL, broken = phase === 'broken', ripped = broken && res.heavy.includes(bag);
  const xml = useMemo(() => openBag(colors, level.cols, level.rows, ripped), [colors, level.cols, level.rows, ripped]);
  const moving = phase === 'lift' || phase === 'safe' || broken;
  return (
    <>
      <Art xml={`<ellipse cx="${w / 2 + 28}" cy="11" rx="${w / 2 + 28}" ry="11" fill="#c98a45" fill-opacity="0.45"/>`} box={`0 0 ${w + 56} 22`} w={w + 56} h={22}
        style={{ position: 'absolute', left: x - 28, top: 603 }} />
      <Animated.View pointerEvents="none" style={{ position: 'absolute', left: x, top: y, width: w, height: h, transformOrigin: '50% 0', transform: [
        { translateY: lift.interpolate({ inputRange: [0, 0.1, 0.35, 0.55, 1], outputRange: [0, 8, -52, -58, -58] }) },
        { rotate: lift.interpolate({ inputRange: [0, 0.1, 0.35, 0.55, 0.75, 0.9, 1], outputRange: ['0deg', '0deg', '-3deg', '3deg', '-2.5deg', '0deg', '0deg'] }) },
      ] }}>
        <Art xml={xml} box={`-40 -72 ${w + 80} ${h + 116}`} w={w + 80} h={h + 116} style={{ position: 'absolute', left: -40, top: -72 }} />
        {ghost?.bag === bag && <SpotBox spot={ghost} level={level} />}
        {placed.filter((p) => p.bag === bag).map((p, k) => {
          const id = level.items[p.i], item = ITEMS[id], s = size(id, p.rot);
          const melt = res.hot.includes(p.i), warm = res.warm.includes(p.i), stuck = res.stuck.includes(p.i), hurt = res.crushed.includes(p.i);
          const burst = broken && !ripped && (hurt || melt || warm || stuck);
          const hatched = !!item.grows && moving && !stuck && !ripped;
          const art = burst ? drawBroken(id, p.rot)
            : hatched ? drawDino('happy')
            : drawItem(id, p.rot, hurt || melt || stuck || ripped ? 'scared' : res.soapy.includes(p.i) ? 'yuck' : 'happy')
              + (item.frozen ? (melt || warm ? DRIP : FROST) : '')
              + (item.grows && !stuck ? '<rect x="5" y="-57" width="52" height="52" rx="12" fill="#c9f29b" fill-opacity="0.22" stroke="#c9f29b" stroke-width="3" stroke-dasharray="7 6"/>' : '');
          const box = { width: s.w * CELL, height: s.h * CELL };
          const picture = <ItemArt id={id} rot={p.rot} xml={art} />;
          const fell = fresh?.i === p.i ? fresh.drop : 0;
          const spin = k % 2 ? '140deg' : '-120deg';
          return (
            <View key={`${p.i}.${p.col}.${p.row}.${p.rot}`} style={[{ position: 'absolute', left: p.col * CELL, top: h - (p.row + s.h) * CELL }, box]}>
              {ripped ? <Moving key="spill" still={still} ms={900} easing={Easing.in(Easing.quad)} path={{ x: [0, (k % 3 - 1) * 50], y: [0, 420], rotate: ['0deg', spin] }} style={box}>{picture}</Moving>
                : burst ? <Moving key="burst" still={still} ms={350} path={{ at: [0, 0.6, 1], scaleX: [0.4, 1.15, 1], scaleY: [1.3, 0.85, 1] }} origin="50% 100%" style={box}>{picture}</Moving>
                : hatched ? <Moving key="hatch" still={still} ms={450} delay={950} path={{ at: [0, 0.7, 1], scaleX: [0.7, 1.08, 1], scaleY: [0.2, 1.12, 1] }} origin="50% 100%" style={box}>{picture}</Moving>
                : <Moving key="rest" still={still || !fell} ms={Math.min(320, 100 + fell / 1.4)} easing={Easing.in(Easing.quad)} path={{ y: [-fell, 0] }} style={box}>
                  <Moving still={still || !fell} ms={220} delay={Math.min(320, 100 + fell / 1.4)} path={{ at: [0, 0.4, 1], scaleX: [1, 1.08, 1], scaleY: [1, 0.86, 1] }} origin="50% 100%" style={box}>{picture}</Moving>
                </Moving>}
            </View>
          );
        })}
        {tip?.spot.bag === bag && <Moving still={still} loop ms={900} path={{ opacity: [1, 0.45, 1] }} style={{ position: 'absolute', left: 0, top: 0 }}><SpotBox spot={tip.spot} level={level} tip /></Moving>}
      </Animated.View>
    </>
  );
}

/** The dashed box where an item would land, or yellow where the hint points. */
function SpotBox({ spot, level, tip }: { spot: Placed; level: Order['level']; tip?: boolean }) {
  const s = size(level.items[spot.i], spot.rot), blocked = spot.row < 0, w = s.w * CELL, h = s.h * CELL;
  const [fill, line] = tip ? ['#ffd23c', '#ffe37a'] : blocked ? ['#ff4b3e', '#ffd9d2'] : ['#fff', '#fff'];
  return (
    <Art xml={`<rect x="3" y="3" width="${w - 6}" height="${h - 6}" rx="12" fill="${fill}" fill-opacity="0.28" stroke="${line}" stroke-width="${tip ? 5 : 3}" stroke-dasharray="9 7"/>`}
      box={`0 0 ${w} ${h}`} w={w} h={h} style={{ position: 'absolute', left: spot.col * CELL, top: blocked ? -12 : level.rows * CELL - (spot.row + s.h) * CELL }} />
  );
}

/** Plays the hinted move over and over: a hand carries the item from the belt over the bag and down to its place, or back out. */
function TipDemo({ tip: { spot, out }, id, slot, bagLeft, bagTop, still }: {
  tip: Tip; id: ItemId; slot: { x: number; w: number }; bagLeft: number; bagTop: number; still: boolean;
}) {
  const s = size(id, spot.rot), w = s.w * CELL, h = s.h * CELL, x = bagLeft + spot.col * CELL, y = FLOOR - (spot.row + s.h) * CELL;
  const box = { position: 'absolute', left: x, top: y, width: w, height: h } as const;
  const picture = <ItemArt id={id} rot={spot.rot} xml={drawItem(id, spot.rot)} />;
  if (still) return out ? null : <View pointerEvents="none" testID="tip" style={[box, { opacity: 0.75 }]}>{picture}</View>;
  const small = Math.min((slot.w - 8) / w, 50 / h), dx = slot.x + slot.w / 2 - x - w / 2, dy = 700 - y - h / 2, over = Math.min(-16, bagTop - 14 - h - y);
  // Belt, picked up, over the bag, a short stop, down in its place, and a rest there.
  const path = out
    ? { at: [0, 0.2, 0.42, 0.75, 0.92, 1], x: [0, 0, 0, dx, dx, dx], y: [0, 0, over, dy, dy, dy], scale: [1, 1.08, 1, small, small, small], opacity: [1, 1, 1, 1, 1, 0] }
    : { at: [0, 0.08, 0.16, 0.46, 0.54, 0.7, 0.92, 1], x: [dx, dx, dx, 0, 0, 0, 0, 0], y: [dy, dy, dy - 12, over, over, 0, 0, 0], scale: [small, small, small * 1.2, 1, 1, 1, 1, 1], opacity: [0, 1, 1, 1, 1, 1, 1, 0] };
  return (
    <View pointerEvents="none" testID="tip" style={box}>
      <Moving still={false} loop ms={2800} origin="50% 50%" path={path} style={{ width: w, height: h }}>
        {picture}
        <Art xml={HAND} box="-4 -6 52 68" w={52} h={68} style={{ position: 'absolute', left: w / 2 - 12, top: h / 2 - 4 }} />
      </Moving>
    </View>
  );
}

export function CoinPill({ coins, edge }: { coins: number; edge: string }) {
  return (
    <View accessible accessibilityLabel={`${coins} coins`} style={[styles.coins, { borderColor: edge }]}>
      <Coin size={30} /><Text maxFontSizeMultiplier={1.1} style={styles.coinText}>{coins}</Text>
    </View>
  );
}

export function StarPill({ stars, edge }: { stars: number; edge: string }) {
  return (
    <View accessible accessibilityLabel={`${stars} stars`} style={[styles.coins, { borderColor: edge }]}>
      <Art xml={star(true)} box="-4 -4 108 104" w={31} h={30} /><Text maxFontSizeMultiplier={1.1} style={styles.coinText}>{stars}</Text>
    </View>
  );
}

const UNDO = '<path d="M13 6L5 14l8 8M6 14h14a8 8 0 0 1 0 16h-6" fill="none" stroke="#1f5f66" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>';
const BULB = '<path d="M17 2a13 13 0 0 1 7 24v3H10v-3a13 13 0 0 1 7 -24Z" fill="#fff" stroke="#7a4b00" stroke-width="3.5"/><path d="M12 34h10" stroke="#7a4b00" stroke-width="4" stroke-linecap="round"/>';
const VIDEO = '<path d="M4 2L12 7L4 12Z" fill="#fff" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>';
const HAND = '<path d="M10 4a7 7 0 0 1 14 0v20l14 3q9 3 8 12l-3 18H16L2 38q-3 -8 5 -9l3 3Z" fill="#fff" stroke="#123f42" stroke-width="3.5" stroke-linejoin="round"/>';

const styles = StyleSheet.create({
  hud: { position: 'absolute', left: 16, right: 16, top: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { paddingHorizontal: 22, paddingVertical: 8, borderRadius: 18 },
  coins: { height: 54, paddingLeft: 8, paddingRight: 14, borderRadius: 16, backgroundColor: '#fff', borderBottomWidth: 5, flexDirection: 'row', alignItems: 'center', gap: 7 },
  coinText: { fontFamily: FONT.black, fontSize: 19, color: INK },
  bubble: { position: 'absolute', left: 178, top: 98, width: 196, paddingHorizontal: 16, paddingVertical: 11, borderRadius: 22, borderBottomLeftRadius: 6, backgroundColor: '#fff', borderBottomWidth: 5 },
  say: { fontFamily: FONT.black, fontSize: 18, lineHeight: 23, color: INK },
  goals: { position: 'absolute', right: 16, top: 190, alignItems: 'flex-end', gap: 6 },
  row: { position: 'absolute', left: 16, right: 16, top: 622, height: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tools: { position: 'absolute', left: 16, right: 16, top: 756, flexDirection: 'row', gap: 12 },
  badge: { position: 'absolute', right: -7, top: -8, width: 27, height: 27, borderRadius: 14, backgroundColor: '#d3264f', alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontFamily: FONT.black, fontSize: 16, lineHeight: 21, color: '#fff' },
  dim: { position: 'absolute', top: 0, backgroundColor: '#0b2c2e99', zIndex: 25 },
});
