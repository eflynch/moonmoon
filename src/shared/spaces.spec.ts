import { validateSpace, webAddress, type Tile } from './spaces';

const colors = { background: '#e5e5e5', tile: '#ffffff', text: '#000000', link: '#003399', bar: '#6699cc', highlight: '#ff6600' };
const tile: Tile = { id: 'a', kind: 'text', width: 2, title: 'Hi', body: 'hello' };
const song = `/api/audio/${'a'.repeat(36)}.mp3`;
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

  it('keeps pictures on image tiles only', () => {
    const image = ok.photo;
    const result = validateSpace({ ...ok, tiles: [{ ...tile, image }, { ...tile, id: 'b', kind: 'image', image }] });
    expect(result).toMatchObject({ tiles: [tile, { id: 'b', body: '', image }] });
    expect(result).not.toHaveProperty('tiles.0.image');
  });

  it('keeps songs in order with their titles', () => {
    const songs = [{ url: song, title: ' Howl ' }, { url: song, title: 'Again' }];
    expect(validateSpace({ ...ok, tiles: [{ ...tile, kind: 'music', songs }] })).toMatchObject({
      tiles: [{ songs: [{ url: song, title: 'Howl' }, { url: song, title: 'Again' }] }],
    });
  });

  it('only hides profiles', () => {
    const tiles = [{ ...tile, kind: 'profile', hidden: true }, { ...tile, id: 'b', hidden: true }];
    const result = validateSpace({ ...ok, tiles });
    expect(result).toHaveProperty('tiles.0.hidden', true);
    expect(result).not.toHaveProperty('tiles.1.hidden');
  });

  it('keeps a marquee’s colours', () => {
    const marquee = { ...tile, kind: 'marquee', body: '', text: 'hi', textColor: '#ff00aa', rainbow: true };
    expect(validateSpace({ ...ok, tiles: [marquee] })).toHaveProperty('tiles.0', marquee);
    expect(validateSpace({ ...ok, tiles: [{ ...marquee, kind: 'moon' }] })).not.toHaveProperty('tiles.0.textColor');
  });

  it('tidies the other kinds of tile', () => {
    const extras = { friends: ['kim', 'kim', 'lee'], date: '2027-02-28', yearly: true, text: ' hi ' };
    const links = [{ url: 'example.com', title: '' }, { url: '', title: ' ' }, { url: 'http://a.b/c', title: ' C ' }];
    const tiles = (['friends', 'countdown', 'marquee', 'links', 'moon'] as const).map((kind) => ({ ...tile, id: kind, kind, ...extras, links }));
    const base = (kind: string) => ({ ...tile, id: kind, kind, body: '' });
    expect(validateSpace({ ...ok, tiles })).toMatchObject({
      tiles: [
        { ...base('friends'), friends: ['kim', 'lee'] },
        { ...base('countdown'), date: '2000-02-28', yearly: true },
        { ...base('marquee'), text: 'hi' },
        { ...base('links'), links: [{ url: 'https://example.com/', title: 'example.com' }, { url: 'http://a.b/c', title: 'C' }] },
        base('moon'),
      ],
    });
    expect(validateSpace({ ...ok, tiles: [{ ...tile, kind: 'friends', friends: [] }] })).not.toHaveProperty('tiles.0.friends');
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
    ['a tile picture from another site', { tiles: [{ ...tile, kind: 'image', image: 'https://a.b/c.png' }] }],
    ['a song from another site', { tiles: [{ ...tile, kind: 'music', songs: [{ url: 'https://a.b/c.mp3', title: 'x' }] }] }],
    ['a song with no title', { tiles: [{ ...tile, kind: 'music', songs: [{ url: song, title: ' ' }] }] }],
    ['a music tile with no list of songs', { tiles: [{ ...tile, kind: 'music' }] }],
    ['a link that runs a script', { tiles: [{ ...tile, kind: 'links', links: [{ url: 'javascript:alert(1)', title: 'x' }] }] }],
    ['a link with no address', { tiles: [{ ...tile, kind: 'links', links: [{ url: '', title: 'x' }] }] }],
    ['a date that doesn’t exist', { tiles: [{ ...tile, kind: 'countdown', date: '2027-02-30' }] }],
    ['a marquee that goes on', { tiles: [{ ...tile, kind: 'marquee', text: 'x'.repeat(201) }] }],
    ['a marquee colour that could smuggle in CSS', { tiles: [{ ...tile, kind: 'marquee', text: 'x', fillColor: 'url(//x)' }] }],
    ['a top nine', { tiles: [{ ...tile, kind: 'friends', friends: [...'abcdefghi'] }] }],
    ['repeated ids', { tiles: [tile, tile] }],
    ['too much text across tiles', { tiles: ['a', 'b'].map((id) => ({ ...tile, id, body: 'x'.repeat(30_000) })) }],
    ['an unclear public setting', { isPublic: 'false' }],
  ])('rejects %s', (_, change) => {
    expect(typeof validateSpace({ ...ok, ...change })).toBe('string');
  });
});

it('only accepts web addresses', () => {
  expect(webAddress('HTTP://Example.com/a b')).toBe('http://example.com/a%20b');
  for (const bad of ['', 'javascript:alert(1)', 'data:text/html,x', 'mailto:a@b.co', 'file:///etc', 'localhost', '//x', 'https://bank.com@evil.co']) {
    expect(webAddress(bad)).toBeNull();
  }
});
