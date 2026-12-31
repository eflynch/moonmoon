import type { SpaceColors, Tile } from '../../shared/spaces';

export const THEMES: { name: string; colors: SpaceColors }[] = [
  {
    name: 'Classic',
    colors: { background: '#e5e5e5', tile: '#ffffff', text: '#000000', link: '#003399', bar: '#6699cc', highlight: '#ff6600' },
  },
  {
    name: 'Night',
    colors: { background: '#0e1016', tile: '#1d2433', text: '#f1ecdf', link: '#e9c46a', bar: '#3d5a80', highlight: '#e9c46a' },
  },
  {
    name: 'Bubblegum',
    colors: { background: '#ff9ed2', tile: '#fff0f8', text: '#4a1236', link: '#b0136f', bar: '#d63a94', highlight: '#8a2be2' },
  },
  {
    name: 'Hacker',
    colors: { background: '#000000', tile: '#071207', text: '#33ff66', link: '#ffff66', bar: '#0b6623', highlight: '#33ff66' },
  },
];

/** What a new space starts with. */
export const STARTER_TILES: Tile[] = [
  { id: 'profile', kind: 'profile', width: 2, title: '', body: '' },
  {
    id: 'blurbs',
    kind: 'text',
    width: 4,
    title: 'My Blurbs',
    body: '### About me:\n\nThanks for the add!\n\n### Who I’d like to meet:\n\nThe moon.',
  },
  {
    id: 'interests',
    kind: 'text',
    width: 2,
    title: 'My Interests',
    body: '| | |\n| --- | --- |\n| General | |\n| Music | |\n| Movies | |\n| Television | |\n| Books | |\n| Heroes | |',
  },
  { id: 'friends', kind: 'friends', width: 4, title: 'My Friend Space', body: '' },
];
