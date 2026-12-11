// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { useEqualizer } from './equalizer';

describe('equalizer importCustomPreset validation', () => {
  beforeEach(() => {
    localStorage.removeItem('isopod:eq-custom-presets');
    useEqualizer.setState({ customPresets: [], preset: 'flat' });
  });

  it('rejects oversized preset payloads (> 64 KB)', () => {
    const oversized = 'x'.repeat(64 * 1024 + 1);
    const res = useEqualizer.getState().importCustomPreset(oversized);
    expect(res.success).toBe(false);
  });

  it('clamps out-of-range, NaN, and Infinity gains for 5-band and 10-band presets', () => {
    const fiveBand = JSON.stringify({
      name: '  Bass\u0000Heavy  ',
      bassBoost: 999,
      gains: [-50, NaN, 25, Infinity, 3.3],
    });
    const r1 = useEqualizer.getState().importCustomPreset(fiveBand);
    expect(r1.success).toBe(true);
    const p1 = useEqualizer.getState().customPresets.at(-1)!;
    expect(p1.name).toBe('BassHeavy');
    expect(p1.bassBoost).toBe(12);
    expect(p1.gains).toEqual([-12, -12, 0, 0, 12, 12, 0, 0, 3.5, 3.5]);

    const tenBand = JSON.stringify({
      name: 'TenBand',
      bassBoost: NaN,
      gains: [100, -100, null, 'bad', 6, -6, 0, 1.2, 2.7, -3.1],
    });
    const r2 = useEqualizer.getState().importCustomPreset(tenBand);
    expect(r2.success).toBe(true);
    const p2 = useEqualizer.getState().customPresets.at(-1)!;
    expect(p2.bassBoost).toBe(0);
    expect(p2.gains).toEqual([12, -12, 0, 0, 6, -6, 0, 1, 2.5, -3]);
  });
});
