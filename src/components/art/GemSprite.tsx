import type { Metal } from '@/data/types';
import { buildFacets, gemBox, pts2s, staticTone, type Lod } from '@/lib/art/gems';
import type { Shape } from '@/data/types';

/**
 * Hidden SVG sprite, rendered once in the root layout. It holds:
 *  - metal gradients (m-{metal}-d|v|h|r) used by every piece of art
 *  - pearl + soft-shadow gradients
 *  - gem symbols (g-round-xs|sm|lg, g-oval, g-pear, g-emerald). Palette comes from the
 *    `.gem-*` class on the <use> element (CSS variables inherit into the symbol).
 */

const STOPS: Record<Metal, [number, string][]> = {
  yellow: [[0, '#fff6cf'], [0.2, '#f7d878'], [0.46, '#d4a03a'], [0.6, '#f4d06c'], [0.8, '#bb8626'], [1, '#8f5f12']],
  rose: [[0, '#ffede2'], [0.2, '#f7cab5'], [0.46, '#d49278'], [0.6, '#f3c1aa'], [0.8, '#b9755c'], [1, '#8e5440']],
  white: [[0, '#ffffff'], [0.2, '#eef0f6'], [0.46, '#bcc2d2'], [0.6, '#e8ebf2'], [0.8, '#9ba2b6'], [1, '#737b91']],
  oxidised: [[0, '#c9ced8'], [0.2, '#8d939f'], [0.46, '#4d525e'], [0.6, '#7c828e'], [0.8, '#343741'], [1, '#1f2128']],
  antique: [[0, '#f1e0a4'], [0.2, '#d2b768'], [0.46, '#a07c30'], [0.6, '#c8a850'], [0.8, '#7f5f1e'], [1, '#5a4010']],
};
const RADIAL: Record<Metal, [number, string][]> = {
  yellow: [[0, '#fff3c4'], [0.35, '#f1c85f'], [0.7, '#c9922c'], [1, '#8f5f12']],
  rose: [[0, '#ffe9de'], [0.35, '#f1bda7'], [0.7, '#c98871'], [1, '#8e5440']],
  white: [[0, '#ffffff'], [0.35, '#e6e9f1'], [0.7, '#aab1c4'], [1, '#737b91']],
  oxidised: [[0, '#b4bac6'], [0.35, '#7d838f'], [0.7, '#444853'], [1, '#1f2128']],
  antique: [[0, '#ecd990'], [0.35, '#c4a350'], [0.7, '#92702a'], [1, '#5a4010']],
};

const metals: Metal[] = ['yellow', 'rose', 'white', 'oxidised', 'antique'];

function Symbol({ id, shape, lod }: { id: string; shape: Shape; lod: Lod }) {
  const box = gemBox(shape);
  const facets = buildFacets(shape, lod);
  return (
    <symbol id={id} viewBox={`${box.x0} ${box.y0} ${box.w} ${box.h}`} overflow="visible">
      {facets.map((f, i) => (
        <polygon key={i} className={`gt${staticTone(f)}${lod === 'xs' ? '' : ' gf'}`} points={pts2s(f.pts)} />
      ))}
    </symbol>
  );
}

export function GemSprite() {
  return (
    <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }}>
      <defs>
        {metals.map((m) => (
          <g key={m}>
            <linearGradient id={`m-${m}-d`} x1="0" y1="0" x2="1" y2="1">
              {STOPS[m].map(([o, c]) => (
                <stop key={o} offset={o} stopColor={c} />
              ))}
            </linearGradient>
            <linearGradient id={`m-${m}-v`} x1="0" y1="0" x2="0" y2="1">
              {STOPS[m].map(([o, c]) => (
                <stop key={o} offset={o} stopColor={c} />
              ))}
            </linearGradient>
            <linearGradient id={`m-${m}-h`} x1="0" y1="0" x2="1" y2="0">
              {STOPS[m].map(([o, c]) => (
                <stop key={o} offset={o} stopColor={c} />
              ))}
            </linearGradient>
            <radialGradient id={`m-${m}-r`} cx="0.34" cy="0.28" r="0.85">
              {RADIAL[m].map(([o, c]) => (
                <stop key={o} offset={o} stopColor={c} />
              ))}
            </radialGradient>
          </g>
        ))}
        <radialGradient id="pearl" cx="0.36" cy="0.3" r="0.82">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.38" stopColor="#f7eceb" />
          <stop offset="0.78" stopColor="#dfcdcd" />
          <stop offset="1" stopColor="#b9a1a5" />
        </radialGradient>
        <radialGradient id="art-shadow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#1a1646" stopOpacity="0.24" />
          <stop offset="0.6" stopColor="#1a1646" stopOpacity="0.08" />
          <stop offset="1" stopColor="#1a1646" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="art-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#9a91e4" stopOpacity="0.3" />
          <stop offset="0.55" stopColor="#463ea6" stopOpacity="0.12" />
          <stop offset="1" stopColor="#463ea6" stopOpacity="0" />
        </radialGradient>
        <filter id="art-lift" x="-12%" y="-10%" width="124%" height="130%" colorInterpolationFilters="sRGB">
          <feDropShadow dx="0" dy="7" stdDeviation="7" floodColor="#1a1646" floodOpacity="0.2" />
        </filter>
        <Symbol id="g-round-xs" shape="round" lod="xs" />
        <Symbol id="g-round-sm" shape="round" lod="sm" />
        <Symbol id="g-round-lg" shape="round" lod="lg" />
        <Symbol id="g-oval" shape="oval" lod="lg" />
        <Symbol id="g-pear" shape="pear" lod="lg" />
        <Symbol id="g-emerald" shape="emerald" lod="lg" />
      </defs>
    </svg>
  );
}
