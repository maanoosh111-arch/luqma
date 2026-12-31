export interface Product {
  id: 'strawberry' | 'chocolate' | 'pistachio' | 'blueberry';
  name: string;
  subtitle: string;
  price: number;
  paper: string;
  ink: string;
  glow: string;
  bgCenter: string;
  bgEdge: string;
  desc: string;
  fillingNotes: string;
  allergens: string;
  thumb: string;
  boxThumb: string;
  meshUrl: string;
}

export const CURRENCY = 'SAR';
export const BOX_CAPACITY = 6;

export const DOUGH_INGREDIENTS =
  'Stone-milled wheat flour, whole milk, cornstarch, yeast, freshly ground green cardamom, cane sugar, sea salt, and golden frying oil.';

export const PRODUCTS: Product[] = [
  {
    id: 'strawberry',
    name: 'Strawberry',
    subtitle: 'Wild Berry & Vanilla Cream',
    price: 12,
    paper: '#ffabca',
    ink: '#51102e',
    glow: '#ffdae6',
    bgCenter: '#fff2f6',
    bgEdge: '#ee7ca8',
    desc: 'A crisp golden luqayma revealing whipped Madagascar vanilla cream, jewel-bright strawberry preserve, and warm ribbons of berry glaze.',
    fillingNotes:
      'Syrup and toasted sesame seeds. Fresh strawberries, slow-simmered strawberry preserve, vanilla cream, and strawberry glaze.',
    allergens: 'Wheat, milk, and sesame.',
    thumb: '/assets/thumb0.png',
    boxThumb: '/assets/box0.png',
    meshUrl: '/assets/mesh0.saql',
  },
  {
    id: 'chocolate',
    name: 'Chocolate',
    subtitle: 'Dark Ganache & Cocoa Cream',
    price: 14,
    paper: '#ffb269',
    ink: '#461919',
    glow: '#ffe2ac',
    bgCenter: '#fff6e2',
    bgEdge: '#de8740',
    desc: 'Crisp cardamom pastry generously filled with dark chocolate ganache and whipped cocoa cream, finished with delicate milk chocolate curls.',
    fillingNotes:
      'Syrup and toasted sesame seeds. Heavy cream, Dutch-process cocoa, dark chocolate, milk chocolate, cocoa butter, and soy lecithin.',
    allergens: 'Wheat, milk, sesame, and soy.',
    thumb: '/assets/thumb1.png',
    boxThumb: '/assets/box1.png',
    meshUrl: '/assets/mesh1.saql',
  },
  {
    id: 'pistachio',
    name: 'Pistachio',
    subtitle: 'Roasted Green Nut & White Chocolate',
    price: 16,
    paper: '#c2e873',
    ink: '#193c23',
    glow: '#f0ffc8',
    bgCenter: '#f8ffdf',
    bgEdge: '#8fc146',
    desc: 'Velvety roasted pistachio cream folded with silky white chocolate and crushed kernels, encased in a warm sesame-kissed shell.',
    fillingNotes:
      'Syrup and toasted sesame seeds. Cream, stone-ground pistachio paste, roasted pistachio kernels, white chocolate, and soy lecithin.',
    allergens: 'Wheat, milk, sesame, soy, and pistachio.',
    thumb: '/assets/thumb2.png',
    boxThumb: '/assets/box2.png',
    meshUrl: '/assets/mesh2.saql',
  },
  {
    id: 'blueberry',
    name: 'Blueberry',
    subtitle: 'Velvet Compote & Vanilla Cream',
    price: 14,
    paper: '#c4b0ff',
    ink: '#291259',
    glow: '#e6dcff',
    bgCenter: '#f5efff',
    bgEdge: '#957be2',
    desc: 'Tart wild blueberry compote swirled into airy vanilla cream beneath a shimmering golden crust and violet berry drizzle.',
    fillingNotes:
      'Syrup and toasted sesame seeds. Wild blueberries, blueberry compote, vanilla bean, whipped cream, and blueberry glaze.',
    allergens: 'Wheat, milk, and sesame.',
    thumb: '/assets/thumb3.png',
    boxThumb: '/assets/box3.png',
    meshUrl: '/assets/mesh3.saql',
  },
];

export const ROUTE_PALETTES: Record<
  'story' | 'delivery' | 'box' | 'review' | 'done',
  { paper: string; ink: string; glow: string; bgCenter: string; bgEdge: string }
> = {
  story: { paper: '#ffcd72', ink: '#521732', glow: '#ffefa1', bgCenter: '#fff9de', bgEdge: '#eaa43e' },
  delivery: { paper: '#c3b3ff', ink: '#301555', glow: '#f7dbf4', bgCenter: '#faf2ff', bgEdge: '#9a7ee6' },
  box: { paper: '#ffb7cb', ink: '#55142f', glow: '#ffeadc', bgCenter: '#fff4ef', bgEdge: '#ee89ab' },
  review: { paper: '#ffb7cb', ink: '#55142f', glow: '#ffeadc', bgCenter: '#fff4ef', bgEdge: '#ee89ab' },
  done: { paper: '#ffb7cb', ink: '#55142f', glow: '#ffeadc', bgCenter: '#fff4ef', bgEdge: '#ee89ab' },
};

export function formatMoney(amount: number): string {
  return `${CURRENCY} ${amount.toLocaleString('en-US')}`;
}

export function formatPieceCount(count: number): string {
  if (count === 0) return '0 pieces';
  if (count === 1) return '1 piece';
  return `${count} pieces`;
}
