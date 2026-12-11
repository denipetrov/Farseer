import { describe, expect, it } from 'vitest';
import {
  classRender,
  findGearRenders,
  gearAssetUrl,
  gearModelUrl,
  normaliseGearPath,
  weaponRenders,
} from './gearRenders';

describe('gear renders', () => {
  it('resolves a path as wow.export writes it', () => {
    expect(
      normaliseGearPath(
        'sets/warrior/1/..\\..\\..\\item\\objectcomponents\\head\\helm_plate_raidwarrior_d_01pvp.png',
      ),
    ).toBe('item/objectcomponents/head/helm_plate_raidwarrior_d_01pvp.png');
    expect(normaliseGearPath('sets/./mage//1/humanmale_hd.bin')).toBe(
      'sets/mage/1/humanmale_hd.bin',
    );
  });

  it('finds a model with its picture, per class and season, and the weapons by type', () => {
    const { classes, weapons } = findGearRenders([
      'sets/warrior/1/humanmale_hd.gltf',
      'sets/warrior/1/humanmale_hd.png',
      'sets/warrior/1/humanmale_hd.bin',
      'sets/warrior/1/data-1.png',
      'sets/mage/1/humanmale_hd.gltf',
      'sets/weapons/1/2h_sword/humanmale_hd.gltf',
      'sets/weapons/1/2h_sword/humanmale_hd.png',
    ]);
    expect([...classes.keys()]).toEqual(['warrior/1']);
    expect(classes.get('warrior/1')).toEqual({
      preview: 'sets/warrior/1/humanmale_hd.png',
      model: 'sets/warrior/1/humanmale_hd.gltf',
    });
    expect(weapons.get(1)?.map((w) => w.type)).toEqual(['2h_sword']);
  });

  it('lists the mounts with a model, by creature display id', () => {
    const { classes, mounts } = findGearRenders([
      'mounts/100260.glb',
      'mounts/106798.glb',
      'mounts/readme.txt',
      'sets/druid/1/humanmale_hd.obj',
      'sets/druid/1/humanmale_hd.png',
    ]);
    expect([...mounts]).toEqual([100260, 106798]);
    expect([...classes.keys()]).toEqual(['druid/1']);
  });

  it('lists the tabards with a model and picture, by item id', () => {
    const { tabards, classes } = findGearRenders([
      'tabards/272005/humanmale_hd.obj',
      'tabards/272005/humanmale_hd.png',
      'tabards/272006/humanmale_hd.obj',
      'tabards/_shared/humanmale_hd_4531024.png',
    ]);
    expect([...tabards.keys()]).toEqual([272005]);
    expect(tabards.get(272005)).toEqual({
      preview: 'tabards/272005/humanmale_hd.png',
      model: 'tabards/272005/humanmale_hd.obj',
    });
    expect(classes.size).toBe(0);
  });

  it("gives a tabard of the same look as another that one's render", () => {
    const { tabards } = findGearRenders(
      ['tabards/272005/humanmale_hd.obj', 'tabards/272005/humanmale_hd.png'],
      {},
      { '272007': 272005, '1': 999 },
    );
    expect(tabards.get(272007)?.model).toBe('tabards/272005/humanmale_hd.obj');
    expect(tabards.has(1)).toBe(false);
  });

  it('prefers an OBJ to a glTF of the same picture', () => {
    const { classes } = findGearRenders([
      'sets/druid/1/humanmale_hd.gltf',
      'sets/druid/1/humanmale_hd.obj',
      'sets/druid/1/humanmale_hd.png',
    ]);
    expect(classes.get('druid/1')?.model).toBe('sets/druid/1/humanmale_hd.obj');
  });

  it('gives a class-season sharing an exported outfit that one’s render', () => {
    const { classes } = findGearRenders(
      ['sets/warrior/19/humanmale_hd.obj', 'sets/warrior/19/humanmale_hd.png'],
      { 'warrior/20': 'warrior/19', 'paladin/26': 'deathknight/26' },
    );
    expect(classes.get('warrior/20')).toEqual(classes.get('warrior/19'));
    expect(classes.get('warrior/20')?.model).toBe('sets/warrior/19/humanmale_hd.obj');
    // Nothing to point at: still none
    expect(classes.has('paladin/26')).toBe(false);
  });

  it('reads a class’s set and a season’s weapons from the renders found', () => {
    const renders = findGearRenders([
      'sets/druid/1/humanmale_hd.obj',
      'sets/druid/1/humanmale_hd.png',
      'sets/weapons/1/2h_sword/humanmale_hd.gltf',
      'sets/weapons/1/2h_sword/humanmale_hd.png',
    ]);
    expect(classRender(renders, 'druid', 1)?.model).toBe('sets/druid/1/humanmale_hd.obj');
    expect(classRender(renders, 'druid', 1)?.preview).toMatch(
      /\/sets\/druid\/1\/humanmale_hd\.png$/,
    );
    expect(classRender(renders, 'warrior', 1)).toBeNull();
    expect(classRender(undefined, 'druid', 1)).toBeNull();
    expect(weaponRenders(renders, 1).map((w) => w.type)).toEqual(['2h_sword']);
    expect(weaponRenders(undefined, 1)).toEqual([]);
  });

  it('gives a model’s files their URLs in the bucket, the shared textures from any depth', () => {
    const base = 'https://assets.example';
    expect(gearAssetUrl(gearModelUrl('sets/druid/1/humanmale_hd.obj'), base)).toBe(
      'https://assets.example/sets/druid/1/humanmale_hd.obj',
    );
    const helm =
      '/__gear__/sets/weapons/1/2h_sword/..\\..\\..\\item\\objectcomponents\\head\\helm_plate_raidwarrior_d_01pvp.png';
    expect(gearAssetUrl(helm, base)).toBe(
      'https://assets.example/item/objectcomponents/head/helm_plate_raidwarrior_d_01pvp.png',
    );
    expect(gearAssetUrl('https://example.com/x.png', base)).toBe('https://example.com/x.png');
  });
});
