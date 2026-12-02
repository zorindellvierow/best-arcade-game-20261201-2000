// Wave layouts for Prism Break. Each wave is a grid of 12 columns; one
// character per brick cell:
//   '.' empty          '1' shard, 1 hit, 50 pts
//   '2' twin shard, 2 hits, 100 pts
//   'P' prism, 1 hit, 150 pts — shatters the ball into two
//   'G' gravity shard, 1 hit, 100 pts — bends nearby balls toward itself
// Layouts are hand-drawn, not generated, so every wave plays differently.

export const LEVELS = [
  {
    name: 'FIRST LIGHT',
    rows: [
      '............',
      '.1111111111.',
      '.1111111111.',
      '..11111111..',
      '...111111...',
      '............',
    ],
  },
  {
    name: 'THE LATTICE',
    rows: [
      '............',
      '.1212121212.',
      '.2121212121.',
      '..11111111..',
      '..1P1111P1..',
      '............',
    ],
  },
  {
    name: 'CROSSFIRE',
    rows: [
      '............',
      '.11......11.',
      '.1111..1111.',
      '..11111111..',
      '..1G1111G1..',
      '...222222...',
    ],
  },
  {
    name: 'PRISM VAULT',
    rows: [
      '............',
      '.P11111111P.',
      '.1212222121.',
      '..111PP111..',
      '..1G1111G1..',
      '...111111...',
    ],
  },
  {
    name: 'GRAVITY WELL',
    rows: [
      '............',
      '.2222222222.',
      '.2G111111G2.',
      '..111PP111..',
      '..1P1111P1..',
      '...222222...',
    ],
  },
  {
    name: 'THE CORE',
    rows: [
      '............',
      '.P2P2P2P2P2.',
      '.2222222222.',
      '..G11111G...',
      '..111PP111..',
      '...222222...',
    ],
  },
];
