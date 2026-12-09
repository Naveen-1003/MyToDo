import { fishForCleared, MAX_FISH, nextFishAt, QUESTS_PER_FISH } from '@/logic/sanctuary';

describe('sanctuary fish', () => {
  it('starts with one fish and adds one for every 5 cleared quests', () => {
    expect(fishForCleared(0)).toBe(1);
    expect(fishForCleared(4)).toBe(1);
    expect(fishForCleared(5)).toBe(2);
    expect(fishForCleared(9)).toBe(2);
    expect(fishForCleared(10)).toBe(3);
    expect(fishForCleared(15)).toBe(4);
    expect(fishForCleared(20)).toBe(5);
  });

  it('never exceeds the tank size and tolerates odd input', () => {
    expect(fishForCleared(1000)).toBe(MAX_FISH);
    expect(fishForCleared(-3)).toBe(1);
    expect(fishForCleared(Number.NaN)).toBe(1);
    expect(fishForCleared(7.9)).toBe(2);
  });

  it('says when the next fish arrives, and null when full', () => {
    expect(nextFishAt(0)).toBe(QUESTS_PER_FISH);
    expect(nextFishAt(5)).toBe(10);
    expect(nextFishAt(14)).toBe(15);
    expect(nextFishAt(20)).toBeNull();
  });
});
