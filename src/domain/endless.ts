import { ANSWERS } from './answers';
import { ITEMS } from './items';
import type { ItemId } from './items';
import { LEVELS } from './levels';
import type { Level, Wish } from './levels';
import { check, landing } from './rules';
import type { Placed } from './rules';

export interface Order { number: number; level: Level; answer: number[][] }

// Orders after the three shops are built backwards from a finished, safe bag, so each one has an answer.
const POOLS: ItemId[][] = [
  ['milk', 'apples', 'eggs', 'can', 'melon', 'bread', 'juice', 'cereal', 'cake', 'chips', 'soap', 'sponge'],
  ['tub', 'lolly', 'cones', 'coffee', 'cake', 'milk', 'juice', 'melon', 'can', 'chips', 'cereal'],
  ['dino', 'teddy', 'robot', 'blocks', 'drum', 'ball', 'gift', 'globe'],
];
const STORIES = [
  'I am back! Your bags are the best in town. Can you do it one more time?',
  'I told all my friends about you. No pressure, but they are watching!',
  'I am in a good mood today. Pack it well and I will stay that way!',
  'Same shop, new shopping. I could not carry it all without you!',
  'I tried packing this myself at home. Let us never talk about that.',
  'My shopping list got a little long. All right, it got very long.',
  'I walked past three other shops to come here. You are worth it!',
  'One bag, a lot of things. If anyone can do it, you can!',
];

function randomFrom(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function build(number: number, attempt: number): Order | null {
  const random = randomFrom(number * 7919 + attempt * 104729);
  const pick = <T,>(list: T[]) => list[Math.floor(random() * list.length)];
  const shop = Math.floor((number - 1) / 15) % 3;
  const rows = random() < 0.45 ? 4 : 3, count = rows === 4 ? 8 : 6 + Math.floor(random() * 2);
  const level = { ...pick(LEVELS), cols: 4, rows, items: [] as ItemId[], bags: undefined, limit: undefined, moves: undefined, wish: undefined } as Level;
  const placed: Placed[] = [];
  const add = (id: ItemId) => {
    const spots: Placed[] = [];
    level.items.push(id);
    const i = level.items.length - 1;
    for (const rot of ITEMS[id].turns ? [false, true] : [false]) {
      for (let col = 0; col < level.cols; col++) {
        const row = landing(level, placed, i, 0, col, rot);
        if (row < 0) continue;
        const spot = { i, bag: 0, col, row, rot };
        if (check(level, [...placed, spot]).ok) spots.push(spot);
      }
    }
    if (!spots.length) { level.items.pop(); return; }
    placed.push(pick(spots));
  };
  if (shop === 1) { add('ice'); add('tub'); }
  if (shop === 2) add('blocks');
  for (let tries = 0; tries < 60 && level.items.length < count; tries++) {
    const id = pick(POOLS[shop]);
    if (level.items.filter((other) => other === id).length < 2) add(id);
  }
  if (level.items.length < count - 1) return null;
  if (shop === 2 && !level.items.includes('dino')) return null;

  const single = placed.filter((p) => level.items.filter((id) => id === level.items[p.i]).length === 1);
  const wishes: Wish[] = [];
  for (const a of single) {
    const top: Wish = { top: level.items[a.i] };
    if (a.row > 0 && ITEMS[level.items[a.i]].holds > 0 && check({ ...level, wish: top }, placed).ok) wishes.push(top);
    for (const b of single) {
      const beside: Wish = { beside: [level.items[a.i], level.items[b.i]] };
      if (a.i < b.i && check({ ...level, wish: beside }, placed).ok) wishes.push(beside);
    }
  }
  level.story = pick(STORIES);
  level.say = shop === 1 ? 'Keep it cold, please!' : shop === 2 ? 'Leave room for the dino!' : 'Heavy things go below!';
  const twist = random();
  if (twist < 0.5 && wishes.length) {
    level.wish = pick(wishes);
    const names = (level.wish.beside ?? [level.wish.top!]).map((id) => ITEMS[id].name.toLowerCase());
    level.say = level.wish.top ? `Keep the ${names[0]} on top!` : `Keep ${names.join(' and ')} together!`;
  } else if (twist < 0.75) {
    level.moves = level.items.length + 2;
    level.story = `I am in a hurry today! You have ${level.moves} moves, then I have to run.`;
    level.say = 'Quick, please!';
  }
  // Shuffle the belt so its order does not give the answer away.
  const belt = level.items.map((_, i) => i);
  for (let i = belt.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [belt[i], belt[j]] = [belt[j], belt[i]];
  }
  const items = belt.map((i) => level.items[i]);
  return { number, level: { ...level, items }, answer: placed.map((p) => [belt.indexOf(p.i), p.bag, p.col, p.row, p.rot ? 1 : 0]) };
}

/** The same number always gives the same order, so a saved order can be continued offline. */
export function getOrder(number: number): Order {
  if (number <= LEVELS.length) return { number, level: LEVELS[number - 1], answer: ANSWERS[number - 1] };
  for (let attempt = 0; attempt < 30; attempt++) {
    const order = build(number, attempt);
    if (order) return order;
  }
  const again = (number - 1) % LEVELS.length;
  return { number, level: LEVELS[again], answer: ANSWERS[again] };
}
