import assert from 'node:assert/strict';
import {
  arcContent,
  arcShop,
  arcShots,
  entryStatus,
  factStatus,
  shotsFor,
} from '../../games/arc-raiders/content';
import { ceasefire, conditionsNow, kitAdvice, readConditions } from '../../shared/arcConditions';
import {
  applyVerdicts,
  arcStatus,
  checkArcContent,
  compareAll,
  compareSentence,
  compareWeapon,
  entryFields,
  findOnScreen,
  mergeArcContent,
  searchArc,
  shopFor,
  unlocksAt,
  type ArcEntry,
} from '../../shared/arcRaiders';

/** ARC Raiders guide (npm run test:arc): the shipped content, search, weapon comparison and screen matching. */

let passed = 0;
const test = (name: string, fn: () => void) => {
  try {
    fn();
    passed++;
  } catch (e) {
    console.error(`FAIL ${name}\n`, e);
    process.exitCode = 1;
  }
};

const gun = (name: string, plainType: string, stats: Record<string, number> = {}): ArcEntry => ({
  id: name.toLowerCase().replace(/\W+/g, '-'),
  kind: 'weapon',
  name,
  plainType,
  summary: '',
  stats,
  sources: [],
});
const guns = [
  gun('Kettle', 'Assault rifle', { Range: 40, 'Reload seconds': 5, Damage: 10, 'Rounds per minute': 600 }),
  gun('Stitcher', 'Submachine gun', { Range: 20, 'Reload seconds': 3, Damage: 5, 'Rounds per minute': 1200 }),
  gun('Ferro', 'Rifle', { Range: 60, 'Reload seconds': 4, Damage: 40, 'Rounds per minute': 60 }),
  gun('Il Toro', 'Shotgun', { Range: 20, 'Reload seconds': 4, Damage: 60, 'Rounds per minute': 60 }),
];
const middle = [{ x: 960, y: 540 }];
const line = (text: string, x = 960, y = 540) => ({ text, x, y });
const find = (text: string) => findOnScreen([line(text)], guns, middle);

test('shipped content has no mistakes', () => assert.deepEqual(checkArcContent(arcContent), []));
test('shipped content is there', () => assert.ok(arcContent.guides.length && arcContent.tips.length));

test('reads a name and its tier', () => {
  assert.equal(find('KETTLE II')?.entry.name, 'Kettle');
  assert.equal(find('KETTLE II')?.tier, 'II');
  assert.equal(find('Kettle')?.tier, null);
});
test('tier numerals misread as letters or digits', () => {
  assert.equal(find('Ferro lll')?.tier, 'III');
  assert.equal(find('Ferro 1')?.tier, 'I');
});
test('one wrong letter in a long name still counts, in a short one it doesn’t', () => {
  assert.equal(find('Stltcher I')?.entry.name, 'Stitcher');
  assert.equal(find('Ferry'), null);
});
test('a two-word name', () => assert.equal(find('IL TORO I')?.entry.name, 'Il Toro'));
test('a sentence that mentions a gun is ignored', () =>
  assert.equal(find('Upgrade your Kettle at the Gunsmith bench now'), null));
test('menu words that are skills or traders are ignored', () =>
  assert.equal(
    findOnScreen([line('Celeste')], [{ ...gun('Celeste', 'Trader'), kind: 'trader' }], middle),
    null,
  ));
test('every shipped weapon is recognised by its own name', () => {
  for (const w of arcContent.entries.filter((e) => e.kind === 'weapon'))
    assert.equal(
      findOnScreen([line(`${w.name.toUpperCase()} III`)], arcContent.entries, middle)?.entry.id,
      w.id,
    );
});
test('nothing known on screen', () =>
  assert.equal(findOnScreen([line('Extraction in 02:00'), line('')], guns, middle), null));
test('the nearest name wins', () => {
  const lines = [line('Ferro I', 1700, 1000), line('Kettle I', 1000, 600)];
  assert.equal(findOnScreen(lines, guns, middle)?.entry.name, 'Kettle');
  assert.equal(findOnScreen(lines, guns, [{ x: 1690, y: 990 }])?.entry.name, 'Ferro');
});

test('compares with the average of all guns', () => {
  assert.deepEqual(
    compareWeapon(guns, guns[1]).map((s) => [s.label, s.value, s.average, s.verdict]),
    [
      ['damage per second', 100, 75, 'better'],
      ['range', 20, 35, 'worse'],
      ['reload time', 3, 4, 'better'],
    ],
  );
  assert.equal(
    compareSentence(compareWeapon(guns, guns[1])),
    'Better than average: damage per second and reload time. Worse than average: range.',
  );
});
test('no comparison from too few guns', () => assert.deepEqual(compareWeapon(guns.slice(0, 3), guns[0]), []));

test('search finds plain words and puts names first', () => {
  const c = mergeArcContent([
    {
      entries: guns,
      tips: [
        {
          id: 't',
          topic: 'combat',
          level: 'beginner',
          title: 'Close range',
          text: 'Use the Stitcher.',
          sources: [],
        },
      ],
    },
  ]);
  assert.equal((searchArc(c, 'submachine')[0].item as ArcEntry).name, 'Stitcher');
  assert.deepEqual(
    searchArc(c, 'stitcher').map((h) => h.type),
    ['entry', 'tip'],
  );
  assert.deepEqual(searchArc(c, 'zzz'), []);
});
test('the first file wins when two describe the same thing', () => {
  const c = mergeArcContent([
    { entries: [gun('Kettle', 'First')] },
    { entries: [{ ...gun('KETTLE', 'Second'), id: 'other' }] },
  ]);
  assert.deepEqual(
    c.entries.map((e) => e.plainType),
    ['First'],
  );
});

test('the fact-check removes what is wrong and marks the rest', () => {
  const c = mergeArcContent([{ entries: guns }]);
  const out = applyVerdicts(c, [
    { id: 'kettle', field: null, verdict: 'wrong' },
    { id: 'ferro', field: 'Range', verdict: 'outdated' },
    { id: 'stitcher', field: null, verdict: 'confirmed' },
  ]);
  assert.deepEqual(
    out.entries.map((e) => e.id),
    ['stitcher', 'ferro', 'il-toro'],
  );
  assert.equal(out.entries[1].stats?.Range, undefined);
  assert.equal(out.entries[1].stats?.Damage, 40);
});
test('only the fact-check can call something confirmed', () => {
  assert.equal(arcStatus([], 'confirmed'), 'unchecked');
  assert.equal(arcStatus([], 'disputed'), 'disputed');
  assert.equal(arcStatus([{ id: 'a', field: null, verdict: 'confirmed' }], 'disputed'), 'confirmed');
});
test('an entry is confirmed only when all of it is', () => {
  const range = { id: 'a', field: 'Range', verdict: 'confirmed' as const };
  assert.equal(arcStatus([range], undefined, ['Range']), 'confirmed');
  assert.equal(arcStatus([range], undefined, ['Range', 'Damage']), 'partly');
  assert.equal(
    arcStatus([range, { id: 'a', field: 'Damage', verdict: 'disputed' }], undefined, ['Range', 'Damage']),
    'partly',
  );
  assert.equal(arcStatus([], undefined, ['Range', 'Damage']), 'unchecked');
});

test('shop items find their guide page, whatever the tier', () => {
  const shop = [
    { trader: 'Tian Wen', level: 12, item: 'Osprey II' },
    { trader: 'Tian Wen', level: 7, item: 'Osprey I' },
    { trader: 'Lance', level: 0, item: 'Bandage' },
  ];
  assert.deepEqual(
    shopFor(shop, { name: 'Osprey' }).map((s) => s.level),
    [7, 12],
  );
  assert.equal(shopFor(shop, { name: 'Herbal Bandage' }).length, 0);
});
test('every shop item has a guide page', () => {
  const found = new Set(arcContent.entries.flatMap((e) => shopFor(arcShop, e)));
  assert.deepEqual(
    arcShop.filter((s) => !found.has(s)),
    [],
  );
});
test('no link goes to a site that sells cheats', () => {
  assert.deepEqual(
    arcContent.sources.filter((s) => /arcraidersultimate/.test(s.url)),
    [],
  );
});
test('a level shows what is open and only the next step', () => {
  const at = (level: number) => ({ level, what: `level ${level}`, sources: [] });
  const list = [at(7), at(12), at(12), at(20)];
  assert.deepEqual(unlocksAt(list, 7), { open: [at(7)], next: [at(12), at(12)] });
  assert.deepEqual(unlocksAt(list, 75).next, []);
});

test('a gun is compared with each thing the player chose', () => {
  const [a, b] = guns;
  const keys = (w: ArcEntry, compare: ('average' | 'type' | 'top' | 'mine')[], myGun: string | null) =>
    compareAll(guns, w, { compare, myGun }).map((c) => c.key);
  assert.deepEqual(keys(a, ['mine', 'average'], b.id), ['average', 'mine']);
  assert.deepEqual(keys(a, ['mine'], a.id), []);
  assert.deepEqual(keys(a, ['mine'], null), []);
  assert.deepEqual(keys(a, [], b.id), []);
});
test('every gun in the guide has a comparison with the average gun', () => {
  for (const g of arcContent.entries.filter((e) => e.kind === 'weapon'))
    assert.equal(compareAll(arcContent.entries, g, { compare: ['average'], myGun: null }).length, 1, g.id);
});

const HOUR = 3_600_000;
const NOW = 1_798_000_000_000;
const slot = (name: string, map: string, from: number) => ({
  name,
  map,
  icon: 'x',
  startTime: NOW + from * HOUR,
  endTime: NOW + (from + 1) * HOUR,
});
test('live conditions: what is on now, and where Ceasefire is', () => {
  const c = readConditions(
    {
      region: 'europe',
      data: [
        slot('Ceasefire', 'Dam', 1),
        slot('Night Raid', 'Spaceport', -0.5),
        slot('Ceasefire', 'Blue Gate', -0.5),
      ],
    },
    'europe',
    NOW,
  )!;
  assert.deepEqual(
    conditionsNow(c, NOW).map((s) => s.map),
    ['Blue Gate', 'Spaceport'],
  );
  assert.deepEqual(
    [ceasefire(c, NOW).now.map((s) => s.map), ceasefire(c, NOW).next?.map],
    [['Blue Gate'], 'Dam'],
  );
});
test('a schedule for another region, or a broken one, is not used', () => {
  assert.equal(readConditions({ region: 'europe', data: [slot('Ceasefire', 'Dam', 0)] }, 'asia', NOW), null);
  for (const bad of [
    null,
    'x',
    {},
    { region: 'asia', data: 'no' },
    { region: 'asia', data: [null, { name: 1 }] },
  ])
    assert.equal(readConditions(bad, 'asia', NOW), null);
});
test('no free kit is suggested where the game refuses one', () => {
  assert.equal(kitAdvice('Night Raid', 'Not allowed').free, false);
  assert.equal(kitAdvice('Ceasefire', 'No limit listed').free, true);
});

test('every row of hits-to-knock belongs to a gun in the guide', () => {
  const found = new Set(arcContent.entries.flatMap(shotsFor));
  assert.deepEqual(
    arcShots.filter((r) => !found.has(r)),
    [],
  );
  for (const r of arcShots)
    for (const s of [r.noShield, r.light, r.medium, r.heavy])
      assert.ok(s.head <= s.body && s.head > 0, r.gun);
});

// Not a failure while research is still being checked, but worth seeing.
const unchecked = arcContent.entries.filter((e) => entryStatus(e) === 'unchecked').length;
const openFacts = arcContent.entries.flatMap((e) =>
  entryFields(e)
    .filter((f) => factStatus(e, f) === 'unchecked')
    .map((f) => `${e.id}: ${f}`),
);
console.log(
  `not fact-checked: ${unchecked} whole entries, ${openFacts.length} facts ${openFacts.slice(0, 12).join('; ')}`,
);
console.log(
  `${passed} passed; ${arcContent.guides.length} guides, ${arcContent.tips.length} tips, ${arcContent.entries.length} entries`,
);
