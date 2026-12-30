import { ANSWERS } from './answers';
import { ITEMS } from './items';
import type { ItemId } from './items';
import { LEVELS, PER_SHOP } from './levels';
import type { Level, Who, Wish } from './levels';
import { check, landing } from './rules';
import type { Placed } from './rules';

export interface Order { number: number; level: Level; answer: number[][] }

/*
 * Orders after the 45 written ones. Each is built backwards from a finished, safe bag, so it always has an answer.
 * Then it is packed many times, at random and with care: if the first works too often or the second hardly ever,
 * the order is too easy or too hard and another one is tried.
 */

const POOLS: ItemId[][] = [
  ['milk', 'apples', 'eggs', 'can', 'melon', 'bread', 'juice', 'cereal', 'cake', 'chips', 'soap', 'sponge'],
  ['tub', 'lolly', 'cones', 'coffee', 'cake', 'milk', 'juice', 'melon', 'can', 'chips', 'cereal'],
  ['dino', 'teddy', 'robot', 'blocks', 'drum', 'ball', 'gift', 'globe'],
];

const GREETINGS: Record<Who, string[]> = {
  granny: ['Hello again, dear!', 'My knees hurt, but I came for you.'],
  farmer: ['Howdy! The cows say hi.', 'I parked my tractor outside.'],
  kid: ['Hi! It is me again!', 'I can reach the counter now!'],
  chef: ['My kitchen needs you!', 'Tonight I cook for forty people.'],
  runner: ['Phew! I ran all the way here.', 'Hi! I am warming up.'],
  gym: ['I lifted a car today. Easy.', 'Hello! Look at this arm.'],
  picky: ['I hope it is done right this time.', 'I will be checking your work.'],
  dad: ['Quick, the kids are in the car!', 'I forgot the list, so I took it all.'],
  clown: ['Honk honk! Guess who?', 'My shoes are too big for this shop.'],
  astro: ['We launch in one hour!', 'Space food is awful. Help!'],
  teacher: ['Good morning, class! I mean, hello!', 'My class was noisy today.'],
  pirate: ['Ahoy! I found my way back.', 'My parrot told me to come here.'],
  queen: ['Your Queen has returned.', 'The royal kitchen is empty again.'],
  wizard: ['I appeared by magic!', 'My spell turned dinner into a frog.'],
  penguin: ['Hello! It is too hot outside.', 'I slid all the way here.'],
};
const REQUESTS = [
  ['Pack this well, heavy things down low.', 'All this food has to get home in one piece.', 'Please keep the soft things safe.'],
  ['Everything frozen must stay cold.', 'It is a long, warm walk home, so mind the ice cream.', 'I want no puddles, please!'],
  ['The eggs may hatch on the way, so leave them room.', 'It is a present, so no squashed toys!', 'These toys have a long trip ahead.'],
];
const SAY = ['Heavy things go below!', 'Keep it cold, please!', 'Leave room for the dino!'];
const THANKS = ['Perfect! See you soon!', 'You are the best packer in town!', 'Not a scratch! Thank you!', 'Wow, that was neat work!', 'I am telling all my friends!', 'That is how you pack a bag!'];
const OOPS = ['Oh no, my things!', 'Oops! That did not work.', 'Hmm, that looks bad.', 'Oh dear, what a mess!'];

const NAMES = Object.fromEntries(LEVELS.map(({ who, name }) => [who, name])) as Record<Who, string>;
const CROWD = Object.keys(GREETINGS) as Who[];

function randomFrom(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(list: T[], random: () => number): T[] {
  const mixed = [...list];
  for (let i = mixed.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [mixed[i], mixed[j]] = [mixed[j], mixed[i]];
  }
  return mixed;
}

/** Who brings this order, without building it. Everyone comes once in fifteen orders, never twice in a row. */
export function customerOf(number: number): { who: Who; name: string } {
  if (number <= LEVELS.length) return LEVELS[number - 1];
  const page = Math.floor((number - 1) / PER_SHOP), at = (number - 1) % PER_SHOP;
  const lineUp = (p: number) => shuffle(CROWD, randomFrom(p * 6151));
  const today = lineUp(page), before = page * PER_SHOP > LEVELS.length ? lineUp(page - 1)[PER_SHOP - 1] : LEVELS[LEVELS.length - 1].who;
  if (today[0] === before) [today[0], today[7]] = [today[7], today[0]];
  return { who: today[at], name: NAMES[today[at]] };
}

/** How often packing without thinking works, from 0 to 1. */
export function luck(level: Level, random: () => number, tries = 40): number {
  let wins = 0;
  for (let t = 0; t < tries; t++) {
    const placed: Placed[] = [];
    for (const i of shuffle(level.items.map((_, k) => k), random)) {
      const rot = !!ITEMS[level.items[i]].turns && random() < 0.5, bag = Math.floor(random() * (level.bags ?? 1));
      const first = Math.floor(random() * level.cols);
      for (let k = 0; k < level.cols; k++) { // the first column with room, so a full column alone does not count as a mistake
        const col = (first + k) % level.cols, row = landing(level, placed, i, bag, col, rot);
        if (row >= 0) { placed.push({ i, bag, col, row, rot }); break; }
      }
    }
    if (placed.length === level.items.length && check(level, placed).ok) wins++;
  }
  return wins / tries;
}

/** Whether a player who only avoids mistakes the bag already shows wins often enough. */
export function isFair(level: Level, random: () => number, enough = 4, tries = 100): boolean {
  for (let t = 0, wins = 0; t < tries; t++) {
    const placed: Placed[] = [], left = level.items.map((_, i) => i);
    for (let moved = true; left.length && moved;) {
      const drops = left.flatMap((i) => (ITEMS[level.items[i]].turns ? [false, true] : [false]).flatMap((rot) =>
        Array.from({ length: level.cols * (level.bags ?? 1) }, (_, k) => ({ i, rot, bag: Math.floor(k / level.cols), col: k % level.cols }))));
      moved = false;
      for (const drop of shuffle(drops, random)) {
        const row = landing(level, placed, drop.i, drop.bag, drop.col, drop.rot);
        if (row < 0) continue;
        placed.push({ ...drop, row });
        if (check(level, placed).safe) { left.splice(left.indexOf(drop.i), 1); moved = true; break; }
        placed.pop();
      }
    }
    if (!left.length && check(level, placed).ok && ++wins === enough) return true;
  }
  return false;
}

function build(number: number, attempt: number): Order | null {
  const random = randomFrom(number * 7919 + attempt * 104729);
  const pick = <T,>(list: T[]) => list[Math.floor(random() * list.length)];
  const theme = Math.floor((number - 1) / PER_SHOP) % POOLS.length, hard = Math.min(1, (number - LEVELS.length) / 90);
  const { who, name } = customerOf(number);
  // Two bags bring a weight limit. Frozen things need too much company for that.
  const twoBags = theme !== 1 && random() < 0.3;
  const wide = random() < 0.35, tall = !wide && random() < 0.6;
  const level: Level = {
    who, name, story: '', say: SAY[theme], thanks: pick(THANKS), oops: pick(OOPS),
    cols: twoBags ? 2 : wide ? 5 : 4, rows: twoBags || wide ? 3 : tall ? 4 : 3, items: [], ...(twoBags ? { bags: 2 as const } : {}),
  };
  const count = 6 + Math.floor(random() * (hard < 0.4 ? 2 : 3));

  const placed: Placed[] = [];
  const add = (id: ItemId) => {
    const i = level.items.push(id) - 1, spots: Placed[] = [];
    for (const rot of ITEMS[id].turns ? [false, true] : [false]) {
      for (let bag = 0; bag < (level.bags ?? 1); bag++) {
        for (let col = 0; col < level.cols; col++) {
          const row = landing(level, placed, i, bag, col, rot);
          const spot = { i, bag, col, row, rot };
          if (row >= 0 && check(level, [...placed, spot]).ok) spots.push(spot);
        }
      }
    }
    if (!spots.length) { level.items.pop(); return; }
    // Prefer standing on something: tall piles make better puzzles than one flat row.
    const stacked = spots.filter((spot) => spot.row > 0);
    placed.push(pick(stacked.length && random() < 0.6 ? stacked : spots));
  };
  if (theme === 1) { add('ice'); add(pick(['tub', 'lolly'])); }
  if (theme === 2) { add(pick(['blocks', 'drum'])); add('dino'); }
  if (twoBags && random() < 0.4) add('balloon');
  for (let tries = 0; tries < 60 && level.items.length < count; tries++) {
    const id = pick(POOLS[theme]);
    if (level.items.filter((other) => other === id).length < 2) add(id);
  }
  if (level.items.length < count) return null;
  if (theme === 1 && level.items.filter((id) => ITEMS[id].frozen).length < 2) return null;
  if (theme === 2 && !level.items.includes('dino')) return null;

  if (twoBags) {
    const { kg } = check(level, placed);
    level.limit = Math.max(...kg);
    if (Math.min(...kg) < 1 || kg[0] + kg[1] < level.limit * 1.5) return null;
    level.say = `Only ${level.limit} in each bag!`;
  }
  const single = placed.filter((p) => level.items.filter((id) => id === level.items[p.i]).length === 1);
  const wishes: Wish[] = [];
  for (const a of single) {
    const top: Wish = { top: level.items[a.i] };
    // Things that must be on top anyway make no wish.
    if (a.row > 0 && ITEMS[level.items[a.i]].holds > 1 && check({ ...level, wish: top }, placed).ok) wishes.push(top);
    for (const b of single) {
      const beside: Wish = { beside: [level.items[a.i], level.items[b.i]] };
      if (a.i < b.i && check({ ...level, wish: beside }, placed).ok) wishes.push(beside);
    }
  }
  let extra = '';
  if (wishes.length && random() < 0.55 + hard * 0.25) {
    level.wish = pick(wishes);
    const names = (level.wish.beside ?? [level.wish.top!]).map((id) => ITEMS[id].name.toLowerCase());
    level.say = level.wish.top ? `Keep the ${names[0]} on top!` : `Keep ${names.join(' and ')} together!`;
    extra = level.wish.top ? ` The ${names[0]} goes on top!` : ` ${ITEMS[level.wish.beside![0]].name} and ${names[1]} stay together!`;
  }
  if (random() < 0.2 + hard * 0.2) {
    level.moves = level.items.length + (hard < 0.5 ? 3 : 2);
    extra += ` You have ${level.moves} moves!`;
  } else if (twoBags) extra += ` Each bag holds ${level.limit}.`;
  level.story = `${pick(GREETINGS[who])} ${extra ? extra.trim() : pick(REQUESTS[theme])}`;

  // Shuffle the belt so its order does not give the answer away.
  const belt = shuffle(level.items.map((_, i) => i), random);
  level.items = belt.map((i) => level.items[i]);
  return { number, level, answer: placed.map((p) => [belt.indexOf(p.i), p.bag, p.col, p.row, p.rot ? 1 : 0]) };
}

const recent = new Map<number, Order>();

/** The same number always gives the same order, so a saved order can be continued offline. */
export function getOrder(number: number): Order {
  if (number <= LEVELS.length) return { number, level: LEVELS[number - 1], answer: ANSWERS[number - 1] };
  const known = recent.get(number);
  if (known) return known;
  // Orders get stricter until about order 135. Every fifth order is a breather.
  const breather = number % 5 === 1, [low, high] = breather ? [0.08, 0.35] : [0, 0.2 - 0.12 * Math.min(1, (number - LEVELS.length) / 90)];
  let best: Order | null = null, nearest = 2;
  for (let attempt = 0, built = 0; attempt < 90 && built < 16; attempt++) {
    const order = build(number, attempt);
    if (!order) continue;
    built++;
    const chance = luck(order.level, randomFrom(number * 31 + attempt));
    // Too easy or too hard for its place. Orders that careful play hardly ever solves come last.
    const off = Math.max(low - chance, chance - high, 0) || (isFair(order.level, randomFrom(number * 17 + attempt)) ? 0 : 1);
    if (off < nearest) { best = order; nearest = off; }
    if (!off) break;
  }
  const again = (number - 1) % LEVELS.length;
  const order = best ?? { number, level: LEVELS[again], answer: ANSWERS[again] };
  if (recent.size > 20) recent.clear();
  recent.set(number, order);
  return order;
}
