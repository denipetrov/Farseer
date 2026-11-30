import { describe, expect, it } from 'vitest';
import { armoryUrl } from './armory';

describe('armoryUrl', () => {
  it('builds the user’s link', () => {
    expect(armoryUrl('us', 'andorhal', 'Goodgirl', 'en')).toBe(
      'https://worldofwarcraft.blizzard.com/en-us/worldsoul/us/armory/character/andorhal/Goodgirl',
    );
  });

  it('speaks the site’s language, English as the region does', () => {
    expect(armoryUrl('eu', 'tarren-mill', 'Andymeow', 'en')).toContain('/en-gb/worldsoul/eu/');
    expect(armoryUrl('EU', 'Tarren-Mill', 'Andymeow', 'de')).toBe(
      'https://worldofwarcraft.blizzard.com/de-de/worldsoul/eu/armory/character/tarren-mill/Andymeow',
    );
    expect(armoryUrl('kr', 'azshara', 'X', 'ko')).toContain('/ko-kr/');
    expect(armoryUrl('us', 'x', 'Y', 'es')).toContain('/es-mx/');
  });

  it('keeps names with accents safe in the path', () => {
    expect(armoryUrl('eu', 'kazzak', 'Æsir', 'en')).toContain('/character/kazzak/%C3%86sir');
  });

  it('has none for China', () => {
    expect(armoryUrl('cn', 'x', 'Y', 'cn')).toBeNull();
  });
});
