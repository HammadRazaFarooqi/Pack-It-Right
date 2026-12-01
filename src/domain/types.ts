import type { BagDecoration, BagExtraId } from './customization';

export type Orientation = 'upright' | 'rotated';

export type SoundType = 'thud' | 'rustle' | 'roll' | 'clink' | 'soft';

export type BagType = 'paper' | 'insulated';

export type CosmeticBagTheme = 'classic_kraft' | 'bakery_stripe' | 'market_olive';

export interface Footprint {
  width: number;
  height: number;
  /** Relative column offsets along base (row = 0 of item) that contact supports. Defaults to [0..width-1]. */
  baseContactOffsets?: number[];
}

export interface GrocerySpec {
  id: string;
  name: string;
  shortName: string;
  weight: number;
  maxCarryLoad: number;
  allowedOrientations: Orientation[];
  footprints: {
    upright: Footprint;
    rotated?: Footprint;
  };
  requiresInsulated?: boolean;
  fragileHint?: string;
  ruleHint: string;
  soundType: SoundType;
  artId: string;
}

export interface BagSpec {
  id: string;
  name: string;
  shortName: string;
  width: number;
  height: number;
  maxWeight: number;
  bagType: BagType;
  cost: number;
}

export interface OrderItemEntry {
  instanceId: string;
  specId: string;
}

export interface PlacedItem {
  instanceId: string;
  specId: string;
  col: number;
  row: number; // 0 = bottom of bag
  orientation: Orientation;
}

export interface BagInstance {
  bagInstanceId: string;
  specId: string;
  items: PlacedItem[];
}

export interface OrderPackingState {
  orderId: string;
  scannedItemIds?: string[];
  counterItemIds: string[]; // instanceIds still on counter
  bags: BagInstance[];
  activeBagId: string;
}

export type ValidationSeverity = 'blocker' | 'issue';

export type IssueKind =
  | 'out_of_bounds'
  | 'overlap'
  | 'forbidden_orientation'
  | 'unsupported'
  | 'unbalanced'
  | 'overloaded'
  | 'bag_overweight'
  | 'needs_insulated'
  | 'items_remaining';

export interface ValidationIssue {
  kind: IssueKind;
  severity: ValidationSeverity;
  message: string;
  bagInstanceId?: string;
  itemInstanceId?: string;
  affectedCells?: Array<{ col: number; row: number }>;
}

/** Exact rational fraction for deterministic load calculations across multiple supports */
export class Fraction {
  readonly num: number;
  readonly den: number;

  constructor(num: number, den = 1) {
    if (den === 0) throw new Error('Division by zero in Fraction');
    if (den < 0) {
      num = -num;
      den = -den;
    }
    const g = Fraction.gcd(Math.abs(num), den);
    this.num = num / g;
    this.den = den / g;
  }

  static zero(): Fraction {
    return new Fraction(0, 1);
  }

  private static gcd(a: number, b: number): number {
    let x = a;
    let y = b;
    while (y !== 0) {
      const t = y;
      y = x % y;
      x = t;
    }
    return x || 1;
  }

  add(other: Fraction): Fraction {
    return new Fraction(this.num * other.den + other.num * this.den, this.den * other.den);
  }

  divInt(divisor: number): Fraction {
    return new Fraction(this.num, this.den * divisor);
  }

  gtInt(value: number): boolean {
    return this.num > value * this.den;
  }

  toNumber(): number {
    return this.num / this.den;
  }

  format(): string {
    if (this.den === 1) return `${this.num}`;
    return `${(this.num / this.den).toFixed(1).replace(/\.0$/, '')}`;
  }
}

export interface ItemValidationStatus {
  itemInstanceId: string;
  supported: boolean;
  balanced: boolean;
  loadOnTop: Fraction;
  overloaded: boolean;
  needsInsulated: boolean;
  issues: ValidationIssue[];
}

export interface BagValidationResult {
  bagInstanceId: string;
  spec: BagSpec;
  totalWeight: number;
  isEmpty: boolean;
  overweight: boolean;
  isValid: boolean;
  itemStatuses: Record<string, ItemValidationStatus>;
  issues: ValidationIssue[];
}

export interface OrderValidationResult {
  canSubmit: boolean;
  isSafe: boolean;
  nonEmptyBagCount: number;
  totalBagPoints: number;
  counterRemaining: number;
  bagResults: Record<string, BagValidationResult>;
  issues: ValidationIssue[];
  primaryBlockingMessage: string | null;
}

export interface PlacementPreviewResult {
  canCommit: boolean; // true if no immediate blocker (fit/orientation)
  wouldHaveArrangementIssue: boolean; // true if unsupported/overloaded/overweight/needs_insulated
  immediateBlocker: ValidationIssue | null;
  arrangementWarnings: ValidationIssue[];
  occupiedCells: Array<{ col: number; row: number }>;
}

export interface AuthoredPlacement {
  specId: string;
  bagIndex: number;
  col: number;
  row: number;
  orientation: Orientation;
}

export interface AuthoredSolution {
  name: string;
  bagSpecIds: string[];
  placements: AuthoredPlacement[];
}

export interface OrderSpec {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  masteryLabel: string;
  ruleIntro?: string;
  allowedBagSpecIds: string[];
  initialBagSpecId: string;
  maxBagsAllowed: number;
  /** Mastery target: if scoringMode is 'bags', nonEmptyBagCount <= targetValue. If 'points', totalBagPoints <= targetValue. */
  scoringMode: 'bags' | 'points';
  targetValue: number;
  items: OrderItemEntry[];
  solutions: AuthoredSolution[];
  tutorialSteps?: string[];
}

export interface OrderSaveRecord {
  checkoutReward?: number;
  safeCleared: boolean;
  smartCleared: boolean;
  bestBagsUsed: number | null;
  bestBagPoints: number | null;
}

export interface SettingsState {
  effectsEnabled: boolean;
  musicEnabled: boolean;
  hapticsEnabled: boolean;
  reducedMotion: boolean;
  tapToPlace: boolean;
  gridAssistDefault: boolean;
}

export interface PlayerProgress {
  coins: number;
  completedCheckouts: number;
  dailyBonusDay: string;
  unlockedBagUpgrade: boolean;
  ownedExtras: BagExtraId[];
  bagDecoration: BagDecoration;
  storeName: string;
  unlockedOrderNumber: number;
  orderRecords: Record<string, OrderSaveRecord>;
  archivedSafeClears: number;
  archivedSmartClears: number;
  unlockedThemes: CosmeticBagTheme[];
  activeTheme: CosmeticBagTheme;
  settings: SettingsState;
}
