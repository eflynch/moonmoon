import { validateSpace, type Tile } from './spaces';

const colors = { background: '#e5e5e5', tile: '#ffffff', text: '#000000', link: '#003399', bar: '#6699cc', highlight: '#ff6600' };
const tile: Tile = { id: 'a', kind: 'text', width: 2, title: 'Hi', body: 'hello' };
const ok = {
  name: ' Alex ',
  mood: 'howling',
  photo: `/api/images/${'a'.repeat(36)}.jpg`,
  backdrop: '',
  colors,
  tiles: [tile],
  isPublic: false,
};

describe('validateSpace', () => {
  it('accepts a good page and tidies it', () => {
    expect(validateSpace({ ...ok, email: 'x', colors: { ...colors, extra: 1 } })).toEqual({ ...ok, name: 'Alex' });
  });

  it.each([
    ['no name', { name: '  ' }],
    ['a colour that could smuggle in CSS', { colors: { ...colors, link: 'url(//x)' } }],
    ['missing colours', { colors: undefined }],
    ['a photo from another site', { photo: 'https://example.com/track.gif' }],
    ['a backdrop that could smuggle in CSS', { backdrop: `${ok.photo}"), url("//x` }],
    ['tiles that aren’t a list', { tiles: {} }],
    ['an empty tile', { tiles: [null] }],
    ['an unknown width', { tiles: [{ ...tile, width: 5 }] }],
    ['an unknown kind', { tiles: [{ ...tile, kind: 'html' }] }],
    ['repeated ids', { tiles: [tile, tile] }],
    ['too much text across tiles', { tiles: ['a', 'b'].map((id) => ({ ...tile, id, body: 'x'.repeat(30_000) })) }],
    ['an unclear public setting', { isPublic: 'false' }],
  ])('rejects %s', (_, change) => {
    expect(typeof validateSpace({ ...ok, ...change })).toBe('string');
  });
});
