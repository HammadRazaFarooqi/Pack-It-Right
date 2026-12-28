import { PER_SHOP } from '../../domain/levels';
import type { ItemId } from '../../domain/items';

export interface Shop {
  name: string; wall: string; shelf: string; awning: string; edge: string; deep: string; decor: string;
  /** Shown when the shop opens: [item, column, row] pictures of the rule broken and kept. */
  rule?: { text: string; bad: [ItemId, number, number][]; good: [ItemId, number, number][]; labels: [string, string] };
}

export const SHOPS: Shop[] = [
  { name: 'Grocery orders', wall: '#a9ebe2', shelf: '#8edbd2', awning: '#ff7d6b', edge: '#b9574a', deep: '#1f5f66',
    decor: '<rect x="206" y="196" width="26" height="56" rx="6"/><rect x="238" y="210" width="34" height="42" rx="6"/><circle cx="298" cy="232" r="20"/><circle cx="334" cy="232" r="20"/><rect x="360" y="190" width="26" height="62" rx="6"/><rect x="4" y="98" width="22" height="52" rx="6"/>' },
  { name: 'Ice cream orders', wall: '#ffd0e1', shelf: '#f7b3cd', awning: '#37bfa7', edge: '#1f8874', deep: '#7a2553',
    decor: '<circle cx="222" cy="206" r="16"/><path d="M206 212h32l-16 40Z"/><circle cx="268" cy="206" r="16"/><path d="M252 212h32l-16 40Z"/><rect x="300" y="190" width="24" height="46" rx="12"/><rect x="309" y="230" width="6" height="22"/><path d="M338 214h46l-7 38h-32Z"/><circle cx="352" cy="206" r="12"/><circle cx="370" cy="206" r="12"/><circle cx="14" cy="116" r="11"/><path d="M3 120h22l-11 30Z"/>',
    rule: { text: 'Ice cream must touch an ice pack. Hot coffee melts it!', bad: [['tub', 0, 0], ['coffee', 1, 0]], good: [['tub', 0, 0], ['ice', 1, 0]], labels: ['Too warm!', 'Nice and cold!'] } },
  { name: 'Toy orders', wall: '#ffe38f', shelf: '#f7cd5c', awning: '#4b7be8', edge: '#2c54ae', deep: '#2b3f8c',
    decor: '<circle cx="224" cy="230" r="22"/><rect x="256" y="222" width="30" height="30" rx="5"/><rect x="288" y="222" width="30" height="30" rx="5"/><rect x="272" y="191" width="30" height="30" rx="5"/><circle cx="354" cy="204" r="15"/><circle cx="342" cy="191" r="7"/><circle cx="366" cy="191" r="7"/><ellipse cx="354" cy="235" rx="18" ry="17"/><rect x="2" y="122" width="26" height="28" rx="5"/>',
    rule: { text: 'A magic egg grows when you lift. Leave the space above it empty!', bad: [['dino', 0, 0], ['ball', 0, 1]], good: [['dino', 0, 0]], labels: ['No room!', 'Rawr!'] } },
];

/** Fifteen orders make a page. After the third page the shops come round again with new orders. */
export const pageOf = (number: number) => Math.floor((number - 1) / PER_SHOP);
export const shopFor = (page: number) => SHOPS[page % SHOPS.length];
export const pageName = (page: number) => page < SHOPS.length ? SHOPS[page].name : `${shopFor(page).name} ${Math.floor(page / SHOPS.length) + 1}`;
