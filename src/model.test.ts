import { describe, expect, it } from 'vitest';
import {
  Post,
  autoLinkRefs,
  buildCaption,
  charsKey,
  defaultSettings,
  findAbbr,
  linkLabel,
  renderLinks,
  buildLinkList,
  buildTitle,
  nextNumber,
  parseBulkLines,
  parseIllustId,
  search,
  seriesKey,
  splitCharacters,
} from './model';

let seq = 0;
const mk = (chars: string, situation: string, number: number, illustId = ''): Post => ({
  id: String(++seq),
  characters: splitCharacters(chars),
  situation,
  number,
  description: '',
  illustId,
  createdAt: seq,
  updatedAt: seq,
});

const posts = [
  mk('甘織れな子＆琴紗月', '攻め', 1, '149961440'),
  mk('甘織れな子＆琴紗月', '攻め', 2, '149992313'),
  mk('琴紗月&甘織れな子', '攻め', 3, '151689661'),
  mk('甘織れな子＆王塚真唯', '水着', 1, '150000000'),
];

describe('parseIllustId', () => {
  it('accepts various formats', () => {
    expect(parseIllustId('https://www.pixiv.net/artworks/151757375')).toBe('151757375');
    expect(parseIllustId('https://www.pixiv.net/en/artworks/151757375?x=1')).toBe('151757375');
    expect(parseIllustId('illust/151757375')).toBe('151757375');
    expect(parseIllustId('１５１７５７３７５')).toBe('151757375');
    expect(parseIllustId('abc')).toBe('');
  });
});

describe('series', () => {
  it('treats character order as the same series', () => {
    expect(seriesKey(['甘織れな子', '琴紗月'], '攻め')).toBe(seriesKey(['琴紗月', '甘織れな子'], '攻め'));
  });
  it('computes next number', () => {
    expect(nextNumber(posts, seriesKey(['甘織れな子', '琴紗月'], '攻め'))).toBe(4);
    expect(nextNumber(posts, seriesKey(['新キャラ'], 'x'))).toBe(1);
  });
  it('builds title', () => {
    expect(buildTitle(posts[0])).toBe('甘織れな子＆琴紗月 攻め');
    expect(buildTitle(posts[1])).toBe('甘織れな子＆琴紗月 攻め 2');
  });
  it('builds caption with all previous links', () => {
    const key = seriesKey(['甘織れな子', '琴紗月'], '攻め');
    const { lines } = buildLinkList(posts, key, 4, 'さつれな', 'short');
    expect(buildCaption('解説', lines)).toBe(
      '解説\nさつれな1 illust/149961440\nさつれな2 illust/149992313\nさつれな3 illust/151689661',
    );
  });
});

describe('search', () => {
  it('finds couple by either character', () => {
    expect(search(posts, 'character', '琴紗月', '').length).toBe(3);
    expect(search(posts, 'character', '甘織れな子', '').length).toBe(4);
  });
  it('sorts newest first', () => {
    expect(search(posts, 'character', '紗月', '').map((p) => p.number)).toEqual([3, 2, 1]);
  });
  it('AND search', () => {
    expect(search(posts, 'both', 'れな子', '水着').length).toBe(1);
    expect(search(posts, 'both', '紗月', '水着').length).toBe(0);
  });
  it('situation only', () => {
    expect(search(posts, 'situation', '', '攻').length).toBe(3);
  });
});

describe('parseBulkLines', () => {
  it('parses pixiv caption lines', () => {
    expect(parseBulkLines('さつれな1 illust/149961440\nさつれな２ https://www.pixiv.net/artworks/149992313\n')).toEqual([
      { number: 1, illustId: '149961440' },
      { number: 2, illustId: '149992313' },
    ]);
  });
});

describe('cross-situation links', () => {
  const hug = mk('甘織れな子＆琴紗月', 'ハグ', 1, '100000001');
  const kiss1 = mk('甘織れな子＆琴紗月', 'キス', 1, '100000002');
  const all = [hug, kiss1];

  it('auto links only the same series', () => {
    const key = seriesKey(['甘織れな子', '琴紗月'], 'キス');
    const { refs } = autoLinkRefs(all, key, 2, 'さつれな');
    expect(refs).toEqual([{ postId: kiss1.id, label: 'さつれな1' }]);
  });

  it('renders manual links in the given order with custom labels', () => {
    const lines = renderLinks(
      all,
      [
        { postId: hug.id, label: 'さつれな1' },
        { postId: kiss1.id, label: 'さつれな2' },
        { postId: 'deleted', label: 'さつれな3' },
      ],
      'short',
    );
    expect(lines).toEqual(['さつれな1 illust/100000001', 'さつれな2 illust/100000002']);
  });

  it('shares the abbreviation across situations of the same couple', () => {
    const series = { [charsKey(['琴紗月', '甘織れな子'])]: { abbr: 'さつれな' } };
    expect(findAbbr(series, ['甘織れな子', '琴紗月'], 'キス')).toBe('さつれな');
    expect(findAbbr(series, ['別キャラ'], 'キス')).toBe('');
    // 旧データ（シリーズ単位）も拾う
    const old = { [seriesKey(['甘織れな子', '琴紗月'], '攻め')]: { abbr: 'さつれな' } };
    expect(findAbbr(old, ['琴紗月', '甘織れな子'], 'ハグ')).toBe('さつれな');
  });
});

describe('default link labels', () => {
  it('uses the linked post title as-is when abbreviation is empty', () => {
    const a = mk('甘織れな子＆琴紗月', 'キス', 1, '100000002');
    const b = mk('甘織れな子＆琴紗月', 'キス', 2, '100000003');
    const key = seriesKey(['甘織れな子', '琴紗月'], 'キス');
    expect(linkLabel('', a)).toBe('甘織れな子＆琴紗月 キス');
    expect(linkLabel('', a, { ...defaultSettings, showNumberOne: true })).toBe('甘織れな子＆琴紗月 キス 1');
    expect(linkLabel('さつれな', a)).toBe('さつれな1');
    expect(autoLinkRefs([a, b], key, 3, '').refs.map((r) => r.label)).toEqual([
      '甘織れな子＆琴紗月 キス',
      '甘織れな子＆琴紗月 キス 2',
    ]);
  });
});

describe('resetLinksToAuto', () => {
  it('clears empty manual link lists, or all of them', async () => {
    const { resetLinksToAuto, emptyData } = await import('./model');
    const a = { ...mk('A＆B', 'x', 1, '1'), links: [] };
    const b = { ...mk('A＆B', 'x', 2, '2'), links: [{ postId: a.id, label: 'A1' }] };
    const c = mk('A＆B', 'x', 3, '3');
    const data = { ...emptyData(), posts: [a, b, c] };
    const r1 = resetLinksToAuto(data, true);
    expect(r1.count).toBe(1);
    expect(r1.data.posts.map((p) => p.links)).toEqual([undefined, b.links, undefined]);
    const r2 = resetLinksToAuto(data, false);
    expect(r2.count).toBe(2);
    expect(r2.data.posts.every((p) => p.links === undefined)).toBe(true);
  });
});

describe('BOOTH links', () => {
  it('puts BOOTH lines at the end after one blank line, top page first', async () => {
    const { buildBoothLines } = await import('./model');
    const s = { ...defaultSettings, boothTopUrl: 'https://shop.booth.pm/', boothTopLabel: 'BOOTH', boothLayout: 'inline' as const };
    const lines = buildBoothLines(s, [{ label: '今回の作品', url: 'https://shop.booth.pm/items/123' }, { label: '', url: '  ' }]);
    expect(lines).toEqual(['BOOTH https://shop.booth.pm/', '今回の作品 https://shop.booth.pm/items/123']);
    expect(buildCaption('解説', ['さつれな1 illust/1'], lines)).toBe(
      '解説\nさつれな1 illust/1\n\nBOOTH https://shop.booth.pm/\n今回の作品 https://shop.booth.pm/items/123',
    );
    expect(buildCaption('解説', [], [])).toBe('解説');
    expect(buildBoothLines({ ...defaultSettings, boothTopLabel: '' , boothTopUrl: 'https://shop.booth.pm/' })).toEqual(['https://shop.booth.pm/']);
  });

  it('extracts BOOTH lines from old captions', async () => {
    const { extractBooth, isBoothTop, moveBoothLines, emptyData } = await import('./model');
    expect(isBoothTop('https://shop.booth.pm/')).toBe(true);
    expect(isBoothTop('https://shop.booth.pm/items/1')).toBe(false);
    expect(isBoothTop('https://booth.pm/ja/items/1')).toBe(false);
    const r = extractBooth('解説\n\nBOOTH https://shop.booth.pm/\n新刊 https://booth.pm/ja/items/9');
    expect(r).toEqual({
      description: '解説',
      items: [{ label: '新刊', url: 'https://booth.pm/ja/items/9' }],
      top: { label: 'BOOTH', url: 'https://shop.booth.pm/' },
    });
    const post = { ...mk('A＆B', 'x', 1, '1'), description: '解説\nBOOTH https://shop.booth.pm/' };
    const plain = { ...mk('A＆B', 'x', 2, '2'), description: '解説だけ' };
    const m = moveBoothLines({ ...emptyData(), posts: [post, plain] });
    expect(m.count).toBe(1);
    expect(m.data.posts[0].description).toBe('解説');
    expect(m.data.posts[1]).toBe(plain);
  });
});

describe('BOOTH catalog', () => {
  it('collects item links from posts and filters by character', async () => {
    const { addToCatalog, catalogFor, validateData } = await import('./model');
    const a = { ...mk('甘織れな子＆琴紗月', 'キス', 1, '1'), booth: [{ label: '新刊', url: 'https://s.booth.pm/items/1' }] };
    const b = { ...mk('甘織れな子＆王塚真唯', '水着', 1, '2'), booth: [{ label: '', url: 'https://s.booth.pm/items/1/' }, { label: '画集', url: 'https://s.booth.pm/items/2' }] };
    const cat = addToCatalog([], [a, b]);
    expect(cat.map((c) => [c.label, c.characters])).toEqual([
      ['新刊', ['甘織れな子', '琴紗月', '王塚真唯']],
      ['画集', ['甘織れな子', '王塚真唯']],
    ]);
    const common = { id: 'x', label: '全キャラ', url: 'https://s.booth.pm/items/3', characters: [] };
    expect(catalogFor([...cat, common], ['琴紗月']).map((c) => c.label)).toEqual(['新刊', '全キャラ']);
    expect(catalogFor([...cat, common], ['王塚真唯']).map((c) => c.label)).toEqual(['新刊', '画集', '全キャラ']);
    expect(catalogFor([...cat, common], ['琴紗月', '甘織れな子']).map((c) => c.label)).toEqual(['新刊', '全キャラ']);
    // 古いデータ（一覧なし）は投稿から一覧を作る
    expect(validateData({ posts: [a] }).boothCatalog?.length).toBe(1);
  });
});

describe('BOOTH separate-line layout', () => {
  it('puts the marked label and the URL on separate lines', async () => {
    const { buildBoothLines, extractBooth } = await import('./model');
    const s = { ...defaultSettings, boothTopUrl: 'https://shop.booth.pm/' };
    const lines = buildBoothLines(s, [{ label: '今回の作品', url: 'https://shop.booth.pm/items/88' }, { label: '', url: 'https://shop.booth.pm/items/99' }]);
    expect(lines).toEqual(['▼BOOTH', 'https://shop.booth.pm/', '▼今回の作品', 'https://shop.booth.pm/items/88', 'https://shop.booth.pm/items/99']);
    expect(buildBoothLines({ ...s, boothMark: '' })[0]).toBe('BOOTH');
    // 別の行の形で貼った過去のキャプションも読み取れる
    const r = extractBooth(`解説の最後の行\n\n${lines.join('\n')}`);
    expect(r.description).toBe('解説の最後の行');
    expect(r.top).toEqual({ label: 'BOOTH', url: 'https://shop.booth.pm/' });
    expect(r.items).toEqual([
      { label: '今回の作品', url: 'https://shop.booth.pm/items/88' },
      { label: '', url: 'https://shop.booth.pm/items/99' },
    ]);
    // 記号なしでも、BOOTHの行の続きなら見出しとして取る。解説の行は取らない
    const r2 = extractBooth('解説\nhttps://shop.booth.pm/\n新刊\nhttps://shop.booth.pm/items/1');
    expect(r2.description).toBe('解説');
    expect(r2.items).toEqual([{ label: '新刊', url: 'https://shop.booth.pm/items/1' }]);
  });
});

describe('related works heading', () => {
  it('puts related links under a marked heading after a blank line', async () => {
    const { relatedHeadingLine, buildBoothLines } = await import('./model');
    const s = { ...defaultSettings, boothTopUrl: 'https://shop.booth.pm/' };
    expect(relatedHeadingLine(s)).toBe('▼関連作品');
    expect(buildCaption('解説', ['キス illust/1', 'キス 2 illust/2'], buildBoothLines(s), relatedHeadingLine(s))).toBe(
      '解説\n\n▼関連作品\nキス illust/1\nキス 2 illust/2\n\n▼BOOTH\nhttps://shop.booth.pm/',
    );
    // リンクが無ければ見出しも出さない
    expect(buildCaption('解説', [], [], '▼関連作品')).toBe('解説');
    // 解説のすぐ下の設定なら見出しなし（従来の形）
    expect(relatedHeadingLine({ ...s, relatedLayout: 'inline' })).toBe('');
    expect(relatedHeadingLine({ ...s, boothMark: '★', relatedHeading: '過去作' })).toBe('★過去作');
  });
});
