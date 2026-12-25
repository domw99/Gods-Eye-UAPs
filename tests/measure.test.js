import { describe, it, expect } from 'vitest';
import { measure, heightAt, slantKm, widthAt } from '../src/services/measure.js';

describe('the measuring tool', () => {
  it('gives the distance and the direction each way', () => {
    // London to Paris: about 344 km, leaving to the south-south-east.
    const m = measure({ lat: 51.5074, lon: -0.1278 }, { lat: 48.8566, lon: 2.3522 });
    expect(m.km).toBeCloseTo(343.6, 0);
    expect(m.bearing).toBeCloseTo(148.1, 0);
    expect(m.back).toBeCloseTo(330, 0);
  });

  it('works across the date line, and has no direction for one place twice', () => {
    expect(measure({ lat: 0, lon: 179.5 }, { lat: 0, lon: -179.5 }).km).toBeCloseTo(111.2, 1);
    expect(measure({ lat: 0, lon: 179.5 }, { lat: 0, lon: -179.5 }).bearing).toBeCloseTo(90, 5);
    expect(measure({ lat: 10, lon: 20 }, { lat: 10, lon: 20 })).toEqual({ km: 0, bearing: null, back: null });
  });

  it('turns an angle above the horizon into a height', () => {
    expect(heightAt(1, 45)).toBeCloseTo(1, 2); // close by, the flat triangle
    expect(heightAt(100, 0)).toBeCloseTo(0.785, 2); // on the horizon 100 km off: hidden below by d²/2R
    expect(heightAt(100, 10)).toBeGreaterThan(100 * Math.tan((10 * Math.PI) / 180));
  });

  it('gives no height when none fits', () => {
    for (const [km, e] of [[0, 45], [10, 90], [10, -1], [10, NaN], [10015, 1], [5000, 60]]) expect(heightAt(km, e)).toBeNull();
    expect(slantKm(0, 45)).toBeNull();
  });

  it('turns an apparent width into a size', () => {
    // The Moon's half degree at 10 km is about 87 m.
    expect(widthAt(10, 0, 0.5) * 1000).toBeCloseTo(87.3, 0);
    expect(widthAt(1, 45, 0.5)).toBeCloseTo(slantKm(1, 45) * 0.0087266, 5);
    expect(widthAt(10, 0, 0)).toBeNull();
    expect(widthAt(10, 0, NaN)).toBeNull();
  });
});
