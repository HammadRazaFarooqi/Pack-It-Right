export interface Item {
  name: string;
  /** Size in bag cells. */
  w: number;
  h: number;
  /** Weight. A balloon is negative: it makes a bag lighter. */
  kg: number;
  /** How much weight it can carry on top. */
  holds: number;
  food: boolean;
  /** Tapping it swaps width and height. */
  turns?: boolean;
  /** Must touch something cold and nothing hot. */
  frozen?: boolean;
  cold?: boolean;
  hot?: boolean;
  /** Needs the cell above it empty when the bag is lifted. */
  grows?: boolean;
}

const items = {
  milk:    { name: 'Milk',      w: 1, h: 2, kg: 3, holds: 4, food: true },
  apples:  { name: 'Apples',    w: 2, h: 1, kg: 3, holds: 5, food: true },
  eggs:    { name: 'Eggs',      w: 2, h: 1, kg: 1, holds: 0, food: true },
  can:     { name: 'Soup',      w: 1, h: 1, kg: 2, holds: 9, food: true },
  melon:   { name: 'Melon',     w: 2, h: 1, kg: 5, holds: 5, food: true },
  bread:   { name: 'Bread',     w: 2, h: 1, kg: 1, holds: 1, food: true },
  juice:   { name: 'Juice',     w: 1, h: 1, kg: 2, holds: 3, food: true },
  cereal:  { name: 'Cereal',    w: 1, h: 2, kg: 2, holds: 3, food: true, turns: true },
  cake:    { name: 'Cake',      w: 2, h: 1, kg: 2, holds: 0, food: true },
  chips:   { name: 'Chips',     w: 1, h: 1, kg: 1, holds: 0, food: true },
  soap:    { name: 'Soap',      w: 1, h: 2, kg: 3, holds: 4, food: false, turns: true },
  sponge:  { name: 'Sponge',    w: 1, h: 1, kg: 1, holds: 3, food: false },
  balloon: { name: 'Balloon',   w: 1, h: 1, kg: -3, holds: 0, food: false },
  // Ice cream shop. frozen: must touch something cold and nothing hot.
  tub:     { name: 'Ice cream', w: 1, h: 1, kg: 2, holds: 3, food: true, frozen: true },
  lolly:   { name: 'Ice lolly', w: 1, h: 2, kg: 1, holds: 0, food: true, frozen: true },
  ice:     { name: 'Ice pack',  w: 1, h: 1, kg: 2, holds: 6, food: false, cold: true },
  coffee:  { name: 'Coffee',    w: 1, h: 1, kg: 2, holds: 2, food: true, hot: true },
  cones:   { name: 'Cones',     w: 2, h: 1, kg: 1, holds: 2, food: true },
  // Toy shop. grows: needs the cell above it empty when the bag is lifted.
  dino:    { name: 'Magic egg', w: 1, h: 1, kg: 1, holds: 0, food: false, grows: true },
  teddy:   { name: 'Teddy',     w: 1, h: 2, kg: 2, holds: 2, food: false },
  robot:   { name: 'Robot',     w: 1, h: 2, kg: 4, holds: 5, food: false, turns: true },
  blocks:  { name: 'Blocks',    w: 2, h: 1, kg: 4, holds: 9, food: false },
  drum:    { name: 'Drum',      w: 2, h: 1, kg: 3, holds: 4, food: false },
  ball:    { name: 'Ball',      w: 1, h: 1, kg: 1, holds: 1, food: false },
  gift:    { name: 'Gift',      w: 1, h: 1, kg: 2, holds: 3, food: false },
  globe:   { name: 'Snow globe', w: 1, h: 1, kg: 2, holds: 0, food: false }
} satisfies Record<string, Item>;

export type ItemId = keyof typeof items;
export const ITEMS: Record<ItemId, Item> = items;
