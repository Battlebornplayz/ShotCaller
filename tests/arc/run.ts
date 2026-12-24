import assert from 'node:assert/strict';
import { arcContent } from '../../games/arc-raiders/content';
import { checkArcContent, compareSentence, compareWeapon, findOnScreen, mergeArcContent, searchArc, type ArcEntry } from '../../shared/arcRaiders';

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
  gun('Kettle', 'Assault rifle', { Damage: 10, Range: 40 }),
  gun('Stitcher', 'Submachine gun', { Damage: 10, Range: 20 }),
  gun('Ferro', 'Rifle', { Damage: 40, Range: 60 }),
  gun('Il Toro', 'Shotgun', { Damage: 60, Range: 20 }),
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
test('a sentence that mentions a gun is ignored', () => assert.equal(find('Upgrade your Kettle at the Gunsmith bench now'), null));
test('nothing known on screen', () => assert.equal(findOnScreen([line('Extraction in 02:00'), line('')], guns, middle), null));
test('the nearest name wins', () => {
  const lines = [line('Ferro I', 1700, 1000), line('Kettle I', 1000, 600)];
  assert.equal(findOnScreen(lines, guns, middle)?.entry.name, 'Kettle');
  assert.equal(findOnScreen(lines, guns, [{ x: 1690, y: 990 }])?.entry.name, 'Ferro');
});

test('compares with the average of all guns', () => {
  const c = compareWeapon(guns, guns[2]);
  assert.deepEqual(
    c.map((s) => [s.label, s.average, s.verdict]),
    [
      ['Damage', 30, 'better'],
      ['Range', 35, 'better'],
    ],
  );
  assert.equal(compareSentence(compareWeapon(guns, guns[3])), 'Better than average at damage. Worse at range.');
});
test('no comparison from too few guns', () => assert.deepEqual(compareWeapon(guns.slice(0, 3), guns[0]), []));

test('search finds plain words and puts names first', () => {
  const c = mergeArcContent([
    { entries: guns, tips: [{ id: 't', topic: 'combat', level: 'beginner', title: 'Close range', text: 'Use the Stitcher.', sources: [] }] },
  ]);
  assert.equal((searchArc(c, 'submachine')[0].item as ArcEntry).name, 'Stitcher');
  assert.deepEqual(
    searchArc(c, 'stitcher').map((h) => h.type),
    ['entry', 'tip'],
  );
  assert.deepEqual(searchArc(c, 'zzz'), []);
});
test('the first file wins when two describe the same thing', () => {
  const c = mergeArcContent([{ entries: [gun('Kettle', 'First')] }, { entries: [{ ...gun('KETTLE', 'Second'), id: 'other' }] }]);
  assert.deepEqual(
    c.entries.map((e) => e.plainType),
    ['First'],
  );
});

console.log(`${passed} passed; ${arcContent.guides.length} guides, ${arcContent.tips.length} tips, ${arcContent.entries.length} entries`);
