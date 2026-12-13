// Everything the game knows about materials, clothes, the store and the judges.

// kind: 'fabric' can be sewn into clothes. 'trim' decorates (buttons, ribbon, sparkles).
// finish controls how it looks in 3D.
export const ITEMS = {
  pink_tulle:   { name: 'Pink Tulle',        kind: 'fabric', color: '#ff8fc8', finish: 'tulle',   where: 'closet' },
  denim:        { name: 'Denim Scraps',      kind: 'fabric', color: '#4d74b0', finish: 'denim',   where: 'trash' },
  velvet:       { name: 'Velvet Curtain',    kind: 'fabric', color: '#8a3fb0', finish: 'velvet',  where: 'closet' },
  yellow_tee:   { name: 'Sunny Old T-shirt', kind: 'fabric', color: '#ffd23f', finish: 'cotton',  where: 'trash' },
  silk_scarf:   { name: 'Silk Scarf',        kind: 'fabric', color: '#ff5d6c', finish: 'silk',    where: 'closet' },
  newspaper:    { name: 'Newspaper',         kind: 'fabric', color: '#ece6d6', finish: 'paper',   where: 'trash' },
  bubble_wrap:  { name: 'Bubble Wrap',       kind: 'fabric', color: '#cfefff', finish: 'plastic', where: 'trash' },
  leaves:       { name: 'Autumn Leaves',     kind: 'fabric', color: '#ec8a34', finish: 'natural', where: 'ground' },
  lace:         { name: 'Lace Tablecloth',   kind: 'fabric', color: '#fff6ec', finish: 'lace',    where: 'closet' },
  sequin_tank:  { name: 'Sequin Tank Top',   kind: 'fabric', color: '#a9b4ff', finish: 'sequin',  where: 'closet' },
  mint_sheet:   { name: 'Mint Bedsheet',     kind: 'fabric', color: '#8fe0c2', finish: 'cotton',  where: 'closet' },
  // trims
  bottle_caps:  { name: 'Bottle Caps',       kind: 'trim', color: '#e8443a', finish: 'metal',  where: 'trash' },
  feathers:     { name: 'Feathers',          kind: 'trim', color: '#ffffff', finish: 'cotton', where: 'ground' },
  old_buttons:  { name: 'Odd Buttons',       kind: 'trim', color: '#34b6a0', finish: 'plastic', where: 'closet' },
  shiny_foil:   { name: 'Shiny Foil',        kind: 'trim', color: '#d9dde6', finish: 'metal',  where: 'trash' },
  flowers:      { name: 'Wild Flowers',      kind: 'trim', color: '#ff7ab0', finish: 'natural', where: 'ground' },
  // starter clothes (not collectable)
  basic_white:  { name: 'White Cotton',      kind: 'fabric', color: '#f7f3ee', finish: 'cotton',  where: 'none' },
  basic_pink:   { name: 'Pink Cotton',       kind: 'fabric', color: '#ffb3cf', finish: 'cotton',  where: 'none' },
  // store only
  rainbow_satin:{ name: 'Rainbow Satin',     kind: 'fabric', color: '#ff6fb1', finish: 'rainbow', where: 'store' },
  galaxy:       { name: 'Galaxy Velvet',     kind: 'fabric', color: '#2b2370', finish: 'galaxy',  where: 'store' },
  gold_lame:    { name: 'Gold Lamé',         kind: 'fabric', color: '#e9b949', finish: 'gold',    where: 'store' },
  gingham:      { name: 'Cherry Gingham',    kind: 'fabric', color: '#e5484d', finish: 'gingham', where: 'store' },
  pink_ribbon:  { name: 'Pink Ribbon',       kind: 'trim', color: '#ff86c2', finish: 'silk',   where: 'store' },
  gold_ribbon:  { name: 'Gold Ribbon',       kind: 'trim', color: '#f1c24b', finish: 'metal',  where: 'store' },
  pearl_buttons:{ name: 'Pearl Buttons',     kind: 'trim', color: '#fbf4ea', finish: 'pearl',  where: 'store' },
  sequins:      { name: 'Sequins',           kind: 'trim', color: '#c5a3ff', finish: 'sequin', where: 'store' },
};

export const lootFor = (where) => Object.keys(ITEMS).filter((k) => ITEMS[k].where === where);

// Clothes you can make. slot: where it goes on the girl. Dresses fill top + bottom.
export const PIECES = {
  tee:     { name: 'T-shirt',      slot: 'top',    tool: 'sew',  needs: 1 },
  blouse:  { name: 'Puffy Top',    slot: 'top',    tool: 'sew',  needs: 1 },
  skirt:   { name: 'Skirt',        slot: 'bottom', tool: 'sew',  needs: 1 },
  tutu:    { name: 'Tutu',         slot: 'bottom', tool: 'sew',  needs: 1 },
  pants:   { name: 'Pants',        slot: 'bottom', tool: 'sew',  needs: 1 },
  gown:    { name: 'Ball Gown',    slot: 'dress',  tool: 'sew',  needs: 2 },
  party:   { name: 'Party Dress',  slot: 'dress',  tool: 'sew',  needs: 1 },
  cape:    { name: 'Cape',         slot: 'back',   tool: 'sew',  needs: 1 },
  wings:   { name: 'Fairy Wings',  slot: 'back',   tool: 'glue', needs: 1 },
  bow:     { name: 'Hair Bow',     slot: 'head',   tool: 'glue', needs: 1 },
  crown:   { name: 'Crown',        slot: 'head',   tool: 'glue', needs: 1 },
  beret:   { name: 'Beret',        slot: 'head',   tool: 'sew',  needs: 1 },
  sneakers:{ name: 'Sneakers',     slot: 'shoes',  tool: 'glue', needs: 1 },
  boots:   { name: 'Boots',        slot: 'shoes',  tool: 'glue', needs: 1 },
};

export const PATTERNS = [
  { id: 'plain',   name: 'Plain' },
  { id: 'dots',    name: 'Polka dots' },
  { id: 'stripes', name: 'Stripes' },
  { id: 'stars',   name: 'Stars' },
  { id: 'hearts',  name: 'Hearts' },
  { id: 'checks',  name: 'Checks' },
];

export const STORE = [
  { id: 'rainbow_satin', price: 12 },
  { id: 'galaxy',        price: 15 },
  { id: 'gold_lame',     price: 18 },
  { id: 'gingham',       price: 8 },
  { id: 'pink_ribbon',   price: 4 },
  { id: 'gold_ribbon',   price: 6 },
  { id: 'pearl_buttons', price: 5 },
  { id: 'sequins',       price: 7 },
  { id: 'wagon', price: 30, special: true, name: 'Little Red Wagon', desc: 'Carry 24 things instead of 12' },
];

// Guess for now: three animal judges. Easy to change once Derek and his daughter decide.
export const JUDGES = [
  { name: 'Coco the Poodle',  animal: 'poodle', color: '#f7f2ee', accent: '#ff7ab0' },
  { name: 'Judge Hoot',       animal: 'owl',    color: '#8b6a4f', accent: '#f1c24b' },
  { name: 'Bunny Belle',      animal: 'bunny',  color: '#f3f3f8', accent: '#9fd6ff' },
];

export const BACKPACK_SIZE = 12;
export const WAGON_SIZE = 24;
