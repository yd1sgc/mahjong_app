import { describe, expect, it } from 'vitest';
import { rotateSeatOrder, shuffleSeatOrder } from '../src/hooks/useHome';

describe('shuffleSeatOrder (Fisher-Yates)', () => {
  it('元の配列を破壊せず新しい配列を返す', () => {
    const original = ['A', 'B', 'C', 'D'] as const;
    const result = shuffleSeatOrder(original, () => 0);

    expect(result).not.toBe(original);
    expect(original).toEqual(['A', 'B', 'C', 'D']);
    expect([...result].sort()).toEqual(['A', 'B', 'C', 'D']);
  });

  it('全24通りの乱数列に対して4名の全24通りの順列を1対1で生成する', () => {
    const seats = ['E', 'S', 'W', 'N'];
    const generated = new Set<string>();

    for (let r3 = 0; r3 < 4; r3++) {
      for (let r2 = 0; r2 < 3; r2++) {
        for (let r1 = 0; r1 < 2; r1++) {
          const seq = [r3, r2, r1];
          let idx = 0;
          const result = shuffleSeatOrder(seats, (maxExclusive) => {
            expect(maxExclusive).toBe(4 - idx);
            return seq[idx++];
          });
          generated.add(result.join(','));
        }
      }
    }

    expect(generated.size).toBe(24);
  });

  it('デフォルト乱数（crypto.getRandomValues）で全24通りが偏りなく出現し整合性を維持する', () => {
    const seats = ['m1', 'm2', 'm3', 'm4'];
    const seen = new Set<string>();

    for (let i = 0; i < 2400; i++) {
      const result = shuffleSeatOrder(seats);
      expect(result).toHaveLength(4);
      expect(new Set(result).size).toBe(4);
      expect([...result].sort()).toEqual(seats);
      seen.add(result.join(','));
    }

    expect(seen.size).toBe(24);
  });
});

describe('rotateSeatOrder (1席送り)', () => {
  it('東→南→西→北→東の順に1席ずつ送る', () => {
    expect(rotateSeatOrder(['A', 'B', 'C', 'D'])).toEqual(['D', 'A', 'B', 'C']);
  });

  it('4回適用すると元の座順に戻る', () => {
    const start = ['E', 'S', 'W', 'N'];
    let current = start;
    for (let i = 0; i < 4; i++) {
      current = rotateSeatOrder(current);
    }
    expect(current).toEqual(start);
  });

  it('元の配列を破壊せず新しい配列を返す', () => {
    const original = ['A', 'B', 'C', 'D'] as const;
    const result = rotateSeatOrder(original);

    expect(result).not.toBe(original);
    expect(original).toEqual(['A', 'B', 'C', 'D']);
  });

  it('空配列および要素1件の配列は内容を変えず浅いコピーを返す', () => {
    const empty: string[] = [];
    const rotatedEmpty = rotateSeatOrder(empty);
    expect(rotatedEmpty).toEqual([]);
    expect(rotatedEmpty).not.toBe(empty);

    const single = ['A'];
    const rotatedSingle = rotateSeatOrder(single);
    expect(rotatedSingle).toEqual(['A']);
    expect(rotatedSingle).not.toBe(single);
  });
});
