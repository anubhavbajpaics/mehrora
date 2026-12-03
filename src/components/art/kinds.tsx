import type { ReactNode } from 'react';
import type { ArtKind, Metal, Stone } from '@/data/types';
import {
  Annulus, ChainStroke, Claw, Claws, Gem, Glint, Head, Pearl, Wire,
  arc, fade, loop, n2, P, pathPoints, range, segsD, stageFlags, type Ctx, type MetalRefs,
} from './parts';

/**
 * The drawing for every kind of piece, in a 400×500 box (safe area ≈ x 40–360, y 90–410).
 * Each kind lists the box that spec-view dimension lines wrap, and labels for them.
 */
export interface KindDef {
  box: [number, number, number, number];
  dims: [string, string];
  draw: (c: Ctx) => ReactNode;
}

const rad = (d: number) => (d * Math.PI) / 180;
const ACC: Stone = 'diamond'; // accent stones around coloured centre stones

const ellipseD = (cx: number, cy: number, rx: number, ry: number) => `M${cx - rx} ${cy}A${rx} ${ry} 0 1 1 ${cx + rx} ${cy}A${rx} ${ry} 0 1 1 ${cx - rx} ${cy}Z`;
const edgeProps = (m: MetalRefs) => ({ stroke: m.edge, strokeWidth: 0.9, strokeOpacity: 0.6 });

/* shared small pieces */
function Clasp({ x, y, m }: { x: number; y: number; m: MetalRefs }) {
  return (
    <g>
      <circle cx={x + 15} cy={y} r={4.6} fill="none" stroke={m.d} strokeWidth={2.4} />
      <rect x={x - 11} y={y - 5.5} width={22} height={11} rx={4} fill={m.v} {...edgeProps(m)} />
      <rect x={x - 8} y={y - 3} width={9} height={2.4} rx={1.2} fill={m.hi} opacity=".7" />
    </g>
  );
}

/* ═══════════════════════════ RINGS ═══════════════════════════ */

function Solitaire(c: Ctx) {
  const { m, stone, shape, stage, night } = c;
  const round = shape === 'round';
  const gh = round ? 92 : 104;
  const cy = round ? 184 : 172;
  const s = stageFlags(stage);
  return (
    <>
      <g style={fade(s.sketch)} fill="none" stroke={night ? '#cfc8ea' : m.edge} strokeWidth="1.2" strokeDasharray="5 4">
        <circle cx={200} cy={318} r={100} />
        <circle cx={200} cy={318} r={82} />
        <circle cx={200} cy={cy} r={gh / 2 + 8} />
        <circle cx={200} cy={cy} r={gh / 2} />
        <path d={`M200 ${cy - 70}V424M76 318H324`} strokeDasharray="2 5" opacity=".6" />
      </g>
      <g style={fade(s.metal)}>
        <Annulus cx={200} cy={318} R={100} r={82} m={m} />
        <Head shape={shape} cx={200} cy={cy} h={gh} pad={8} m={m} />
        {s.stamp ? (
          <text x={200} y={413} textAnchor="middle" fontSize="10" fontWeight={600} fill={m.edge} fontFamily="inherit" letterSpacing=".1em" opacity=".85">
            750
          </text>
        ) : null}
      </g>
      <g style={fade(s.gem)}>
        <Gem cx={200} cy={cy} h={gh} shape={shape} stone={stone} />
        <Claws shape={shape} cx={200} cy={cy} h={gh} m={m} />
      </g>
      <g style={fade(s.shine)}>
        <Glint x={181} y={cy - 22} s={15} />
        <Glint x={222} y={cy + 10} s={8} d={0.9} />
        <Glint x={129} y={262} s={7} d={1.5} o={0.8} />
      </g>
    </>
  );
}

function HaloRing(c: Ctx) {
  const { m, stone } = c;
  const cy = 176;
  const gh = 58;
  const ring = gh / 2 + 10;
  return (
    <>
      <Annulus cx={200} cy={318} R={100} r={82} m={m} />
      {[28, 40, 52, 64].flatMap((a) =>
        [-1, 1].map((sg) => {
          const [x, y] = P(200, 318, 91, -90 + sg * a);
          return <Gem key={`${a}${sg}`} cx={x} cy={y} h={10} stone={ACC} />;
        }),
      )}
      <circle cx={200} cy={cy} r={ring + 11} fill={m.r} {...edgeProps(m)} />
      {Array.from({ length: 16 }, (_, i) => P(200, cy, ring, i * 22.5 - 90)).map(([x, y], i) => (
        <Gem key={i} cx={x} cy={y} h={13} stone={ACC} />
      ))}
      <Gem cx={200} cy={cy} h={gh} stone={stone} />
      <Claws shape="round" cx={200} cy={cy} h={gh} m={m} r={3.4} />
      <Glint x={187} y={cy - 17} s={12} />
      <Glint x={226} y={cy + 24} s={7} d={1} />
    </>
  );
}

function Trilogy(c: Ctx) {
  const { m, stone } = c;
  return (
    <>
      <Annulus cx={200} cy={318} R={100} r={82} m={m} />
      <rect x={104} y={150} width={192} height={88} rx={44} fill={m.v} {...edgeProps(m)} />
      <Gem cx={145} cy={198} h={46} stone={stone} />
      <Gem cx={255} cy={198} h={46} stone={stone} />
      <Gem cx={200} cy={182} h={68} stone={stone} />
      {[[116, 186], [172, 160], [228, 160], [284, 186], [172, 216], [228, 216]].map(([x, y], i) => (
        <Claw key={i} x={x} y={y} r={3.4} m={m} />
      ))}
      <Glint x={188} y={162} s={13} />
      <Glint x={266} y={186} s={7} d={1.1} />
    </>
  );
}

function BandRing(c: Ctx) {
  const { m, stone, variant } = c;
  const full = variant === 'full';
  const angles = full ? Array.from({ length: 30 }, (_, i) => -90 + i * 12) : [-40, -20, 0, 20, 40].map((a) => a - 90);
  return (
    <>
      <Annulus cx={200} cy={262} R={100} r={77} m={m} />
      {angles.map((a, i) => {
        const [x, y] = P(200, 262, 88.5, a);
        return <Gem key={i} cx={x} cy={y} h={full ? 17 : 21} stone={stone} />;
      })}
      <Glint x={188} y={174} s={11} />
      <Glint x={282} y={300} s={6} d={1.2} o={0.8} />
    </>
  );
}

function Cocktail(c: Ctx) {
  const { m, stone } = c;
  const shape = c.shape === 'round' ? 'oval' : c.shape;
  const cy = 170;
  return (
    <>
      <Annulus cx={200} cy={318} R={100} r={80} m={m} />
      {[34, 46, 58].flatMap((a) =>
        [-1, 1].map((sg) => {
          const [x, y] = P(200, 318, 90, -90 + sg * a);
          return <Gem key={`${a}${sg}`} cx={x} cy={y} h={11} stone={ACC} />;
        }),
      )}
      <ellipse cx={200} cy={cy} rx={66} ry={78} fill={m.r} {...edgeProps(m)} />
      {Array.from({ length: 18 }, (_, i) => P(200, cy, 52, i * 20 - 90, 1.24)).map(([x, y], i) => (
        <Gem key={i} cx={x} cy={y} h={13} stone={ACC} />
      ))}
      <Gem cx={200} cy={cy} h={86} shape={shape} stone={stone} />
      <Claws shape={shape} cx={200} cy={cy} h={86} m={m} r={3.6} />
      <Glint x={186} y={cy - 24} s={14} />
      <Glint x={224} y={cy + 20} s={8} d={0.8} />
    </>
  );
}

/* ═══════════════════════════ EARRINGS ═══════════════════════════ */

function StudOne({ cx, cy, c }: { cx: number; cy: number; c: Ctx }) {
  const { m, stone, variant } = c;
  const halo = variant === 'halo';
  const gh = halo ? 58 : 88;
  return (
    <g>
      {halo ? (
        <>
          <circle cx={cx} cy={cy} r={gh / 2 + 20} fill={m.r} {...edgeProps(m)} />
          {Array.from({ length: 16 }, (_, i) => P(cx, cy, gh / 2 + 9, i * 22.5 - 90)).map(([x, y], i) => (
            <Gem key={i} cx={x} cy={y} h={12} stone={ACC} />
          ))}
        </>
      ) : (
        <circle cx={cx} cy={cy} r={gh / 2 + (stone === 'pearl' ? 4 : 7)} fill={m.r} {...edgeProps(m)} />
      )}
      <Gem cx={cx} cy={cy} h={gh} stone={stone} />
      {stone !== 'pearl' ? <Claws shape="round" cx={cx} cy={cy} h={gh} m={m} r={halo ? 3.2 : 4.4} /> : null}
      <Glint x={cx - gh * 0.2} y={cy - gh * 0.24} s={halo ? 11 : 15} />
    </g>
  );
}
function Stud(c: Ctx) {
  return (
    <>
      <StudOne cx={128} cy={252} c={c} />
      <StudOne cx={272} cy={252} c={c} />
    </>
  );
}

function HoopOne({ cx, cy, c }: { cx: number; cy: number; c: Ctx }) {
  const { m, stone } = c;
  const R = 60;
  const w = 13;
  const r = R - w / 2;
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={m.edge} strokeWidth={w + 1.2} opacity=".5" />
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={m.d} strokeWidth={w} />
      <path d={arc(cx, cy, r - w * 0.18, r - w * 0.18, 198, 292)} stroke={m.hi} strokeWidth={w * 0.22} fill="none" strokeLinecap="round" opacity=".85" />
      <path d={arc(cx, cy, r + w * 0.18, r + w * 0.18, 14, 84)} stroke={m.edge} strokeWidth={w * 0.18} fill="none" strokeLinecap="round" opacity=".3" />
      {stone !== 'none'
        ? range(105, 255, 9).map((a, i) => {
            const [x, y] = P(cx, cy, r, a);
            return <Gem key={i} cx={x} cy={y} h={10} stone={stone} />;
          })
        : null}
      <rect x={cx - 6} y={cy - R - 3} width={12} height={10} rx={3} fill={m.v} {...edgeProps(m)} />
    </g>
  );
}
function Hoop(c: Ctx) {
  return (
    <>
      <HoopOne cx={130} cy={252} c={c} />
      <HoopOne cx={270} cy={252} c={c} />
      <Glint x={106} y={218} s={9} d={0.4} />
      <Glint x={246} y={218} s={9} d={1} />
    </>
  );
}

function JhumkaOne({ c }: { c: Ctx }) {
  const { m, stone } = c;
  const top: Stone = stone === 'pearl' ? ACC : stone;
  const xs = [-49.7, -33.1, -16.6, 0, 16.6, 33.1, 49.7];
  let skirt = 'M-46 112L-58 142';
  for (let i = 0; i < 7; i++) skirt += 'a8.29 8 0 0 0 16.57 0';
  skirt += 'L46 112Z';
  return (
    <g>
      <rect x={-4} y={12} width={8} height={34} rx={3} fill={m.v} {...edgeProps(m)} />
      <circle r={15} fill={m.r} {...edgeProps(m)} />
      <Gem cx={0} cy={0} h={17} stone={top} />
      <path d="M-44 102A44 58 0 0 1 44 102Z" fill={m.r} {...edgeProps(m)} />
      {[-33, -16.5, 16.5, 33].map((x) => (
        <path key={x} d={`M${x} 102Q${x * 0.55} 62 0 46`} fill="none" stroke={m.edge} strokeWidth=".8" opacity=".5" />
      ))}
      {[[-19, 88], [0, 76], [19, 88]].map(([x, y]) => (
        <Gem key={x} cx={x} cy={y} h={12} stone={stone} />
      ))}
      <rect x={-47} y={100} width={94} height={14} rx={2} fill={m.h} {...edgeProps(m)} />
      {Array.from({ length: 10 }, (_, i) => -40.5 + i * 9).map((x) => (
        <circle key={x} cx={x} cy={107} r={1.7} fill={m.hi} opacity=".9" />
      ))}
      <path d={skirt} fill={m.v} {...edgeProps(m)} />
      {Array.from({ length: 7 }, (_, i) => -42 + i * 14).map((x) => (
        <path key={x} d={`M${x - 4.5} 136V125a4.5 4.5 0 0 1 9 0V136`} fill="none" stroke={m.edge} strokeWidth=".8" opacity=".55" />
      ))}
      {xs.map((x, i) =>
        i === 3 ? null : (
          <g key={x}>
            <line x1={x} y1={150} x2={x} y2={153} stroke={m.edge} strokeWidth=".8" />
            <Pearl cx={x} cy={157.5} r={4.5} />
          </g>
        ),
      )}
      <line x1={0} y1={150} x2={0} y2={158} stroke={m.edge} strokeWidth=".9" />
      <Pearl cx={0} cy={166} r={7.5} />
    </g>
  );
}
function Jhumka(c: Ctx) {
  return (
    <>
      <g transform="translate(124 148) scale(1.12)">
        <JhumkaOne c={c} />
      </g>
      <g transform="translate(276 148) scale(1.12)">
        <JhumkaOne c={c} />
      </g>
    </>
  );
}

function DropOne({ cx, c }: { cx: number; c: Ctx }) {
  const { m, stone, shape } = c;
  const pear = stone !== 'pearl';
  const sh = shape === 'round' || shape === 'oval' ? 'pear' : shape;
  const gh = 104;
  const cy = 286;
  return (
    <g>
      <rect x={cx - 3} y={176} width={6} height={pear ? 52 : 80} rx={2} fill={m.v} {...edgeProps(m)} />
      <circle cx={cx} cy={170} r={15} fill={m.r} {...edgeProps(m)} />
      <Gem cx={cx} cy={170} h={18} stone={ACC} />
      {pear ? (
        <>
          <Head shape={sh} cx={cx} cy={cy} h={gh} pad={7} m={m} />
          <Gem cx={cx} cy={cy} h={gh} shape={sh} stone={stone} />
          <Claws shape={sh} cx={cx} cy={cy} h={gh} m={m} r={3.8} />
          <Glint x={cx - 10} y={cy - 26} s={13} />
        </>
      ) : (
        <>
          <path d={`M${cx - 12} 262Q${cx} 252 ${cx + 12} 262L${cx + 8} 276H${cx - 8}Z`} fill={m.r} {...edgeProps(m)} />
          <Pearl cx={cx} cy={308} r={32} />
        </>
      )}
    </g>
  );
}
function Drop(c: Ctx) {
  return (
    <>
      <DropOne cx={134} c={c} />
      <DropOne cx={266} c={c} />
    </>
  );
}

function ChandbaliOne({ c }: { c: Ctx }) {
  const { m, stone } = c;
  const top: Stone = stone === 'pearl' ? ACC : stone;
  return (
    <g>
      <rect x={-4} y={22} width={8} height={26} rx={3} fill={m.v} {...edgeProps(m)} />
      <circle r={26} fill={m.r} {...edgeProps(m)} />
      {Array.from({ length: 9 }, (_, i) => P(0, 0, 18, i * 40 - 90)).map(([x, y], i) => (
        <Gem key={i} cx={x} cy={y} h={8} stone={ACC} />
      ))}
      <Gem cx={0} cy={0} h={20} stone={top} />
      <path d="M-60 66A66 66 0 1 0 60 66A60 60 0 1 1 -60 66Z" fill={m.d} {...edgeProps(m)} />
      {range(-64, 64, 11).map((a, i) => {
        const [x, y] = P(0, 81, 63, 90 - a);
        return <Gem key={i} cx={x} cy={y} h={i === 5 ? 15 : 12} stone={i % 2 === 0 ? stone : ACC} />;
      })}
      {range(-54, 54, 7).map((a, i) => {
        const x = 66 * Math.sin((a * Math.PI) / 180);
        const y = 92 + 66 * Math.cos((a * Math.PI) / 180);
        const mid = i === 3;
        return (
          <g key={i}>
            <line x1={x} y1={y - 1} x2={x} y2={y + (mid ? 12 : 8)} stroke={m.edge} strokeWidth=".9" />
            <Pearl cx={x} cy={y + (mid ? 19 : 12.5)} r={mid ? 7.2 : 4.6} />
          </g>
        );
      })}
    </g>
  );
}
function Chandbali(c: Ctx) {
  return (
    <>
      <g transform="translate(122 140) scale(1.08)">
        <ChandbaliOne c={c} />
      </g>
      <g transform="translate(278 140) scale(1.08)">
        <ChandbaliOne c={c} />
      </g>
    </>
  );
}

/* ═══════════════════════════ NECKLACES ═══════════════════════════ */

function Pendant(c: Ctx) {
  const { m, stone, shape } = c;
  const gh = shape === 'round' ? 64 : 80;
  return (
    <>
      <ChainStroke d={segsD(loop(84, 340, 128))} m={m} w={3.2} />
      <Clasp x={200} y={84} m={m} />
      <circle cx={200} cy={352} r={7} fill="none" stroke={m.d} strokeWidth={3} />
      <Head shape={shape} cx={200} cy={388} h={gh} pad={7} m={m} />
      <Gem cx={200} cy={388} h={gh} shape={shape} stone={stone} />
      <Glint x={188} y={374} s={12} />
      <Glint x={214} y={398} s={6} d={1} />
    </>
  );
}

function Riviere(c: Ctx) {
  const { m, stone } = c;
  const segs = loop(88, 348, 128);
  return (
    <>
      <Wire d={segsD(segs)} m={m} w={3} />
      {pathPoints(segs, 41, 0.07, 0.93).map((p, i) => {
        const k = Math.abs(p.u - 0.5) / 0.43;
        return <Gem key={i} cx={p.x} cy={p.y} h={17 - 8.4 * Math.pow(k, 1.25)} stone={stone} />;
      })}
      <Clasp x={200} y={88} m={m} />
      <Glint x={188} y={348} s={10} />
      <Glint x={238} y={338} s={7} d={1.1} />
    </>
  );
}

function Medallion(c: Ctx) {
  const { m, stone } = c;
  const cy = 388;
  return (
    <>
      <ChainStroke d={segsD(loop(84, 338, 128))} m={m} w={3.2} />
      <Clasp x={200} y={84} m={m} />
      <circle cx={200} cy={350} r={7} fill="none" stroke={m.d} strokeWidth={3} />
      <circle cx={200} cy={cy} r={46} fill={m.d} {...edgeProps(m)} />
      <circle cx={200} cy={cy} r={40} fill={m.r} {...edgeProps(m)} />
      {Array.from({ length: 36 }, (_, i) => i * 10).map((a) => {
        const long = a % 20 === 0;
        const [x0, y0] = P(200, cy, 17, a);
        const [x1, y1] = P(200, cy, long ? 37 : 31, a);
        return <line key={a} x1={n2(x0)} y1={n2(y0)} x2={n2(x1)} y2={n2(y1)} stroke={m.edge} strokeWidth="1.1" opacity=".55" strokeLinecap="round" />;
      })}
      <circle cx={200} cy={cy} r={15} fill={m.d} {...edgeProps(m)} />
      <Gem cx={200} cy={cy} h={22} stone={stone} />
      <path d={arc(200, cy, 42.5, 42.5, 200, 290)} stroke={m.hi} strokeWidth="2" fill="none" strokeLinecap="round" opacity=".8" />
      <Glint x={188} y={cy - 11} s={9} />
    </>
  );
}

function Strand(c: Ctx) {
  const { m } = c;
  const segs = loop(90, 340, 128);
  return (
    <>
      <path d={segsD(segs)} fill="none" stroke="#8a6b70" strokeWidth="1" opacity=".7" />
      {pathPoints(segs, 35, 0.06, 0.94).map((p, i) => {
        const k = Math.abs(p.u - 0.5) / 0.44;
        return <Pearl key={i} cx={p.x} cy={p.y} r={10.4 - 2 * Math.pow(k, 1.3)} />;
      })}
      <Clasp x={200} y={86} m={m} />
      <Gem cx={200} cy={86} h={7} stone={ACC} />
    </>
  );
}

function Layered(c: Ctx) {
  const { m, stone } = c;
  const a = loop(98, 250, 104);
  const b = loop(98, 336, 128);
  return (
    <>
      <ChainStroke d={segsD(b)} m={m} w={2.8} />
      <ChainStroke d={segsD(a)} m={m} w={2.8} />
      <Clasp x={200} y={98} m={m} />
      <circle cx={200} cy={348} r={6} fill="none" stroke={m.d} strokeWidth={2.6} />
      <Head shape="round" cx={200} cy={372} h={30} pad={5} m={m} />
      <Gem cx={200} cy={372} h={30} stone={stone} />
      <Glint x={193} y={364} s={8} />
    </>
  );
}

function Choker(c: Ctx) {
  const { m, stone } = c;
  const seg = [[[78, 142], [160, 380], [240, 380], [322, 142]] as [[number, number], [number, number], [number, number], [number, number]]];
  const d = segsD(seg);
  const gem: Stone = stone === 'pearl' ? ACC : stone;
  return (
    <>
      <path d="M78 142C70 112 58 92 66 62" fill="none" stroke="#7a1735" strokeWidth="3" strokeLinecap="round" />
      <path d="M322 142C330 112 342 92 334 62" fill="none" stroke="#7a1735" strokeWidth="3" strokeLinecap="round" />
      <circle cx={66} cy={60} r={5} fill="#7a1735" />
      <circle cx={334} cy={60} r={5} fill="#7a1735" />
      <Wire d={d} m={m} w={26} />
      {[78, 322].map((x) => (
        <g key={x}>
          <circle cx={x} cy={142} r={14} fill={m.r} {...edgeProps(m)} />
          <circle cx={x} cy={142} r={4.2} fill="#7a1735" />
          <circle cx={x - 5} cy={137} r={3} fill={m.hi} opacity=".8" />
        </g>
      ))}
      {pathPoints(seg, 11, 0.07, 0.93).map((p, i) => (
        <g key={i} transform={`translate(${n2(p.x)} ${n2(p.y)}) rotate(${n2(p.a + 180)})`}>
          <path d="M-16 6V-12A16 16 0 0 1 16 -12V6Z" fill={m.d} {...edgeProps(m)} />
          <path d="M-11 4V-11A11 11 0 0 1 11 -11V4Z" fill={m.r} {...edgeProps(m)} />
          <Gem cx={0} cy={-8} h={15} shape="oval" stone={gem} />
          <circle cx={0} cy={14} r={2.6} fill={m.hi} stroke={m.edge} strokeWidth=".6" />
        </g>
      ))}
      <Glint x={152} y={268} s={9} />
    </>
  );
}

/* ═══════════════════════════ BRACELETS ═══════════════════════════ */

function Kada(c: Ctx) {
  const { m, stone, variant } = c;
  const cx = 200;
  const cy = 254;
  const R = 122;
  const r = 92;
  const k = 0.9;
  const mid = (R + r) / 2;
  return (
    <>
      <Annulus cx={cx} cy={cy} R={R} r={r} k={k} m={m} />
      <path d={ellipseD(cx, cy, mid, mid * k)} fill="none" stroke={m.edge} strokeWidth=".8" opacity=".4" />
      {variant === 'sunburst'
        ? Array.from({ length: 60 }, (_, i) => i * 6).map((a) => {
            const long = a % 30 === 0;
            const [x0, y0] = P(cx, cy, mid - (long ? 12 : 8), a, k);
            const [x1, y1] = P(cx, cy, mid + (long ? 12 : 8), a, k);
            return <line key={a} x1={n2(x0)} y1={n2(y0)} x2={n2(x1)} y2={n2(y1)} stroke={m.edge} strokeWidth="1" opacity=".55" strokeLinecap="round" />;
          })
        : null}
      {variant === 'stones' ? Array.from({ length: 36 }, (_, i) => i * 10).map((a) => {
            const [x, y] = P(cx, cy, mid, a, k);
            return <Gem key={a} cx={x} cy={y} h={15} stone={stone === 'none' ? ACC : stone} />;
          }) : null}
      {variant === 'arches'
        ? Array.from({ length: 20 }, (_, i) => i * 18).map((a) => {
            const [x, y] = P(cx, cy, mid, a, k);
            const t = (Math.atan2(Math.cos((a * Math.PI) / 180) * k * mid * -1, Math.sin((a * Math.PI) / 180) * mid) * 180) / Math.PI;
            return (
              <g key={a} transform={`translate(${n2(x)} ${n2(y)}) rotate(${n2(-t + 90 + 180)})`}>
                <path d="M-8 9V-3A8 8 0 0 1 8 -3V9Z" fill={m.r} {...edgeProps(m)} />
                <Gem cx={0} cy={0} h={9} stone={stone === 'none' ? ACC : stone} />
              </g>
            );
          })
        : null}
      {!variant && stone === 'diamond'
        ? Array.from({ length: 36 }, (_, i) => i * 10).map((a) => {
            const [x, y] = P(cx, cy, mid, a, k);
            return <Gem key={a} cx={x} cy={y} h={11} stone={ACC} />;
          })
        : null}
      <Glint x={106} y={196} s={11} />
      <Glint x={292} y={318} s={7} d={1} />
    </>
  );
}

function Tennis(c: Ctx) {
  const { m, stone } = c;
  const pearl = stone === 'pearl';
  const cx = 200;
  const cy = 254;
  const rx = 122;
  const ry = 106;
  const n = pearl ? 24 : 32;
  return (
    <>
      <Wire d={ellipseD(cx, cy, rx, ry)} m={m} w={pearl ? 1.6 : 5} />
      {Array.from({ length: n }, (_, i) => i * (360 / n) + 180 / n).map((a) => {
        const [x, y] = P(cx, cy, rx, a, ry / rx);
        return <Gem key={a} cx={x} cy={y} h={pearl ? 17 : 17.5} stone={stone} />;
      })}
      <rect x={cx + rx - 12} y={cy - 8} width={24} height={16} rx={4} fill={m.v} {...edgeProps(m)} />
      <rect x={cx + rx - 8} y={cy - 4} width={12} height={3} rx={1.5} fill={m.hi} opacity=".7" />
      <Glint x={96} y={196} s={10} />
      <Glint x={268} y={346} s={7} d={1.1} />
    </>
  );
}

function ChainBracelet(c: Ctx) {
  const { m, stone } = c;
  const cx = 200;
  const cy = 254;
  return (
    <>
      <ChainStroke d={ellipseD(cx, cy, 118, 98)} m={m} w={3.2} />
      <path d="M318 252C340 258 348 284 338 308" fill="none" stroke="none" />
      <ChainStroke d="M318 252C342 258 350 286 340 310" m={m} w={2.4} />
      <circle cx={340} cy={313} r={4.4} fill={m.r} {...edgeProps(m)} />
      <circle cx={318} cy={254} r={7} fill="none" stroke={m.d} strokeWidth={2.6} />
      <Head shape="round" cx={cx} cy={352} h={32} pad={6} m={m} />
      <Gem cx={cx} cy={352} h={32} stone={stone} />
      <Claws shape="round" cx={cx} cy={352} h={32} m={m} r={3} />
      <Glint x={192} y={343} s={9} />
    </>
  );
}

/* ═══════════════════ WATCH + CUBAN LINKS (menswear and unisex) ═══════════════════ */

/** [centre, edge, dark?] dial colours for each "stone" option. */
const DIAL: Record<Stone, [string, string, boolean]> = {
  diamond: ['#fbf9f4', '#d9d3c6', false],
  ruby: ['#a3173a', '#5e0a20', true],
  emerald: ['#17805f', '#083f2e', true],
  sapphire: ['#2f56b3', '#14275f', true],
  pearl: ['#f5eae8', '#d6bfc0', false],
  none: ['#2a2830', '#0c0b10', true],
};
const HAND: Record<Metal, string> = { yellow: '#f0c75a', rose: '#f3b8a2', white: '#eef1f8', oxidised: '#cfd5e1', antique: '#e2bf6a' };

function Watch(c: Ctx) {
  const { m, stone, metal } = c;
  const cx = 200;
  const cy = 252;
  const [d0, d1, dark] = DIAL[stone];
  const ink = dark ? HAND[metal] : '#1d1419';
  const gid = `wd-${stone}`;
  const at = (deg: number, r: number): [number, number] => [n2(cx + r * Math.sin(rad(deg))), n2(cy - r * Math.cos(rad(deg)))];
  const links = (top: number, dir: 1 | -1) =>
    Array.from({ length: 6 }, (_, i) => {
      const w = 64 - i * 2.2;
      const y = dir === 1 ? top + i * 19 : top - i * 19 - 16;
      return (
        <g key={`${dir}${i}`}>
          <rect x={cx - w / 2} y={y} width={w} height={16} rx={5} fill={m.v} {...edgeProps(m)} />
          <rect x={cx - w / 2 + 4} y={y + 2.4} width={w - 8} height={2.6} rx={1.3} fill={m.hi} opacity=".55" />
          <path d={`M${cx - 1} ${y + 5}V${y + 14}`} stroke={m.edge} strokeOpacity=".25" strokeWidth="1" />
        </g>
      );
    });
  const hand = (deg: number, len: number, w: number, col: string) => {
    const [x, y] = at(deg, len);
    const [bx, by] = at(deg + 180, 9);
    return <path d={`M${bx} ${by}L${x} ${y}`} stroke={col} strokeWidth={w} strokeLinecap="round" />;
  };
  return (
    <>
      <defs>
        <radialGradient id={gid} cx="38%" cy="32%" r="85%">
          <stop offset="0" stopColor={d0} />
          <stop offset="1" stopColor={d1} />
        </radialGradient>
      </defs>
      {/* link strap, upper and lower */}
      {links(60, 1)}
      <g>{links(442, -1)}</g>
      <rect x={cx - 33} y={426} width={66} height={14} rx={4} fill={m.r} {...edgeProps(m)} />
      {/* case + crown */}
      <rect x={cx + 88} y={cy - 10} width={16} height={20} rx={4} fill={m.v} {...edgeProps(m)} />
      <rect x={cx + 91} y={cy - 6} width={5} height={12} rx={2} fill={m.hi} opacity=".6" />
      <Annulus cx={cx} cy={cy} R={94} r={77} m={m} />
      <circle cx={cx} cy={cy} r={77} fill={`url(#${gid})`} />
      <circle cx={cx} cy={cy} r={68} fill="none" stroke={dark ? '#fff' : '#1d1419'} strokeOpacity=".14" strokeWidth="1" />
      {Array.from({ length: 60 }, (_, i) => {
        const big = i % 5 === 0;
        const a = at(i * 6, 67);
        const b = at(i * 6, big ? 61 : 64);
        return <path key={i} d={`M${a[0]} ${a[1]}L${b[0]} ${b[1]}`} stroke={ink} strokeOpacity={big ? 0 : 0.35} strokeWidth=".8" />;
      })}
      {Array.from({ length: 12 }, (_, i) => {
        const q = i % 3 === 0;
        const a = at(i * 30, 60);
        const b = at(i * 30, q ? 46 : 51);
        return <path key={i} d={`M${a[0]} ${a[1]}L${b[0]} ${b[1]}`} stroke={ink} strokeWidth={q ? 4.4 : 2.4} strokeLinecap="round" />;
      })}
      <text x={cx} y={cy - 24} textAnchor="middle" fontSize="7.5" letterSpacing="2.4" fill={ink} opacity=".75" fontFamily="inherit">
        MEHRORA
      </text>
      <text x={cx} y={cy + 33} textAnchor="middle" fontSize="6" letterSpacing="1.6" fill={ink} opacity=".5" fontFamily="inherit">
        QUARTZ
      </text>
      {hand(305, 34, 5.4, ink)}
      {hand(60, 54, 3.6, ink)}
      {hand(150, 58, 1.3, dark ? '#ff6b6b' : '#b3123c')}
      <circle cx={cx} cy={cy} r={5.4} fill={m.r} {...edgeProps(m)} />
      <path d={arc(cx, cy, 70, 70, 196, 262)} stroke="#fff" strokeWidth="6" strokeLinecap="round" fill="none" opacity=".2" />
      <Glint x={146} y={196} s={9} />
    </>
  );
}

/** A flat-lay of oval Cuban links, tilted alternately, running round a loop. */
function CubanLoop({ c, cx, cy, rx, ry, n, lw, lh, sw }: { c: Ctx; cx: number; cy: number; rx: number; ry: number; n: number; lw: number; lh: number; sw: number }) {
  const { m } = c;
  const link = (i: number) => {
    const a = (i * 360) / n - 90;
    const [x, y] = P(cx, cy, rx, a, ry / rx);
    const t = (Math.atan2(ry * Math.cos(rad(a)), -rx * Math.sin(rad(a))) * 180) / Math.PI;
    const tilt = t + (i % 2 ? 34 : -34);
    return (
      <g key={i} transform={`translate(${n2(x)} ${n2(y)}) rotate(${n2(tilt)})`}>
        <ellipse rx={lw} ry={lh} fill="none" stroke={m.edge} strokeWidth={sw + 1.6} opacity=".55" />
        <ellipse rx={lw} ry={lh} fill="none" stroke={m.d} strokeWidth={sw} />
        <ellipse rx={lw} ry={lh} fill="none" stroke={m.hi} strokeWidth={sw * 0.22} opacity=".7" transform="translate(-.6 -.8)" />
      </g>
    );
  };
  const idx = Array.from({ length: n }, (_, i) => i);
  return (
    <>
      {idx.filter((i) => i % 2 === 0).map(link)}
      {idx.filter((i) => i % 2 === 1).map(link)}
    </>
  );
}

function Cuban(c: Ctx) {
  const { m } = c;
  return (
    <>
      <CubanLoop c={c} cx={200} cy={268} rx={116} ry={138} n={32} lw={19} lh={10.5} sw={8} />
      <Clasp x={188} y={124} m={m} />
      <Glint x={108} y={196} s={10} />
      <Glint x={300} y={350} s={7} d={1.1} />
    </>
  );
}

function LinkBracelet(c: Ctx) {
  const { m } = c;
  return (
    <>
      <CubanLoop c={c} cx={200} cy={254} rx={112} ry={92} n={26} lw={16} lh={9} sw={7} />
      <Clasp x={318} y={254} m={m} />
      <Glint x={100} y={206} s={9} />
      <Glint x={262} y={330} s={7} d={1.2} />
    </>
  );
}

export const KINDS: Record<ArtKind, KindDef> = {
  solitaire: { box: [100, 124, 300, 420], dims: ['21 mm', '31 mm'], draw: Solitaire },
  halo: { box: [100, 118, 300, 420], dims: ['21 mm', '31 mm'], draw: HaloRing },
  trilogy: { box: [100, 140, 300, 420], dims: ['21 mm', '29 mm'], draw: Trilogy },
  band: { box: [100, 162, 300, 362], dims: ['21 mm', '21 mm'], draw: BandRing },
  cocktail: { box: [100, 96, 300, 420], dims: ['21 mm', '34 mm'], draw: Cocktail },
  stud: { box: [84, 208, 172, 296], dims: ['6 mm', '6 mm'], draw: Stud },
  hoop: { box: [70, 192, 190, 312], dims: ['14 mm', '14 mm'], draw: Hoop },
  jhumka: { box: [56, 130, 192, 340], dims: ['22 mm', '37 mm'], draw: Jhumka },
  drop: { box: [112, 148, 156, 345], dims: ['9 mm', '24 mm'], draw: Drop },
  chandbali: { box: [48, 128, 196, 350], dims: ['24 mm', '37 mm'], draw: Chandbali },
  pendant: { box: [160, 344, 240, 428], dims: ['10 mm', '12 mm'], draw: Pendant },
  riviere: { box: [100, 84, 300, 350], dims: ['16 in', ''], draw: Riviere },
  medallion: { box: [150, 340, 250, 436], dims: ['15 mm', '16 mm'], draw: Medallion },
  strand: { box: [100, 84, 300, 346], dims: ['18 in', ''], draw: Strand },
  layered: { box: [100, 94, 300, 392], dims: ['16 and 18 in', ''], draw: Layered },
  choker: { box: [62, 58, 338, 330], dims: ['Adjustable, 13 to 15 in', ''], draw: Choker },
  kada: { box: [78, 142, 322, 366], dims: ['Inner 2.4 in', 'Width 12 mm'], draw: Kada },
  tennis: { box: [78, 148, 322, 360], dims: ['7 in', ''], draw: Tennis },
  chain: { box: [82, 156, 350, 384], dims: ['7 in', ''], draw: ChainBracelet },
  cuban: { box: [78, 118, 322, 408], dims: ['20 in', ''], draw: Cuban },
  linkbr: { box: [78, 150, 340, 358], dims: ['7.5 in', ''], draw: LinkBracelet },
  watch: { box: [96, 60, 304, 442], dims: ['Case 36 mm', 'Strap 18 mm'], draw: Watch },
};
