import { motion, useTransform } from 'framer-motion';

const INK = '#2E211B';
const LAYER = 'absolute inset-0 h-full w-full';
const CLOUDS = [
  { top: '9%', pad: '6%', w: '21%', dur: 70, delay: -14, o: 0.92 },
  { top: '27%', pad: '38%', w: '14%', dur: 96, delay: -52, o: 0.7 },
  { top: '3%', pad: '60%', w: '11%', dur: 124, delay: -90, o: 0.55 },
];
// Deterministic "random" particles: [left%, top%, size px, dx px, dy px, seconds, delay]
const POLLEN = [[12, 70, 5, 40, -70, 9, 0], [28, 82, 4, -24, -90, 11, -3], [44, 64, 6, 30, -60, 8, -5], [58, 78, 4, -36, -80, 12, -1], [70, 60, 5, 26, -66, 10, -7], [84, 74, 4, -20, -84, 9, -4], [36, 50, 3, 18, -50, 13, -9], [64, 46, 3, -16, -44, 14, -6]];
const SOOT = [[18, 30, 6, 60, 26, 10, 0], [40, 22, 5, 70, 34, 12, -4], [62, 36, 7, 54, 22, 9, -2], [78, 26, 5, 48, 30, 13, -7], [30, 48, 4, 66, 18, 11, -5], [54, 54, 5, 58, 24, 14, -9]];

function Motes({ items, color, round = true }) {
  return items.map(([l, t, s, dx, dy, dur, delay], i) => (
    <span key={i} className={`absolute animate-mote opacity-0 ${round ? 'rounded-full' : 'rounded-[60%_0_60%_0]'}`}
      style={{ left: `${l}%`, top: `${t}%`, width: s, height: s, background: color, '--dx': `${dx}px`, '--dy': `${dy}px`, animationDuration: `${dur}s`, animationDelay: `${delay}s` }} />
  ));
}

// Sky gradient: clear base with a smog gradient cross-faded on top.
export function Sky({ smog, warm }) {
  const clear = warm ? 'linear-gradient(180deg,#FFE9D2 0%,#FBE3CF 55%,#F8DCC5 100%)' : 'linear-gradient(180deg,#CFE7E2 0%,#E9F2E4 55%,#FFF6E8 100%)';
  return (
    <>
      <div className="absolute inset-0" style={{ background: clear }} aria-hidden />
      <motion.div className="absolute inset-0" style={{ opacity: smog, background: 'linear-gradient(180deg,#B4ABA3 0%,#CFC4B9 55%,#E3D6C8 100%)' }} aria-hidden />
    </>
  );
}

// Farthest layer: sun with slowly turning rays and drifting clouds (HTML so the browser can composite them).
export function FarLayer({ style, smog }) {
  return (
    <motion.div className="absolute inset-0" style={style} aria-hidden>
      <div className="absolute right-[40%] top-[9%] aspect-square h-[23%]">
        <div className="absolute left-[-60%] top-[-60%] h-[220%] w-[220%] rounded-full bg-[radial-gradient(circle,rgba(242,178,92,.5),transparent_62%)]" />
        <svg viewBox="0 0 100 100" className="absolute left-[-40%] top-[-40%] h-[180%] w-[180%] animate-spin-slow">
          {Array.from({ length: 12 }, (_, i) => <line key={i} x1="50" y1="4" x2="50" y2="13" stroke="#E8A04A" strokeWidth="2.4" strokeLinecap="round" transform={`rotate(${i * 30} 50 50)`} />)}
        </svg>
        <div className="absolute inset-0 rounded-full border-[1.5px] border-ink bg-[#F2B25C]" />
        <motion.div className="absolute inset-0 rounded-full bg-[#CDBBA2]" style={{ opacity: smog }} />
      </div>
      {CLOUDS.map((c) => (
        <div key={c.top} className="absolute inset-x-0 animate-drift" style={{ top: c.top, paddingLeft: c.pad, animationDuration: `${c.dur}s`, animationDelay: `${c.delay}s` }}>
          <svg viewBox="0 0 64 28" style={{ width: c.w, opacity: c.o }} className="block h-auto">
            <path d="M10 26 q-9 -2 -6 -10 q3 -7 11 -5 q3 -10 14 -9 q9 1 11 9 q9 -3 13 4 q4 8 -5 11z" fill="#fff" />
          </svg>
        </div>
      ))}
    </motion.div>
  );
}

// Middle layer: skyline, wind turbine, the chimney that only smokes when the air is dirty, and the far hill.
export function MidLayer({ style, smog, clean }) {
  const birds = useTransform(clean, [0.5, 0.85], [0, 1]);
  return (
    <motion.svg viewBox="0 0 400 220" preserveAspectRatio="xMidYMax slice" className={LAYER} style={{ ...style, scale: 1.06 }} aria-hidden>
      <motion.g style={{ opacity: birds }} stroke={INK} strokeWidth="1.6" strokeLinecap="round" fill="none">
        <g className="animate-floaty"><path d="M118 44 q5 -5 9 0 q4 -5 9 0" /><path d="M146 56 q4 -4 7 0 q3 -4 7 0" /></g>
      </motion.g>
      <g fill="#C9B8A6" stroke={INK} strokeWidth="1.4" opacity=".8">
        <rect x="186" y="112" width="18" height="46" /><rect x="208" y="94" width="22" height="64" /><rect x="234" y="120" width="16" height="38" /><rect x="254" y="104" width="20" height="54" />
      </g>
      <g fill="#FFF3D6" opacity=".9">
        {[[212, 100], [221, 100], [212, 112], [221, 124], [258, 110], [266, 122], [190, 120], [238, 128]].map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="4" height="5" rx="1" />)}
      </g>
      <rect x="316" y="112" width="12" height="46" fill="#B5A696" stroke={INK} strokeWidth="1.4" />
      <motion.g style={{ opacity: smog }} fill="#8C847C">
        {[0, 1, 2].map((i) => <circle key={i} cx="322" cy="106" r="7" className="animate-smoke opacity-0" style={{ animationDelay: `${-i * 1.3}s`, transformBox: 'fill-box', transformOrigin: 'center' }} />)}
      </motion.g>
      <path d="M0 150 C70 118 140 128 210 146 C280 164 340 132 400 140 V220 H0Z" fill="#A9B98F" stroke={INK} strokeWidth="1.6" />
      <line x1="92" y1="134" x2="92" y2="98" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
      <g className="animate-spin-slow" style={{ transformBox: 'view-box', transformOrigin: '92px 98px', animationDuration: '7s' }}>
        {[0, 120, 240].map((a) => <path key={a} d="M92 98 q3 -12 0 -24 q-3 12 0 24z" fill="#fff" stroke={INK} strokeWidth="1.2" transform={`rotate(${a} 92 98)`} />)}
      </g>
      <circle cx="92" cy="98" r="2.4" fill={INK} />
    </motion.svg>
  );
}

function Tree({ x, y, s = 1, color = '#71865A', grow, i = 0 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <motion.g style={{ scale: grow, originX: 0.5, originY: 1 }}>
        <g className="animate-sway-tree" style={{ transformBox: 'fill-box', transformOrigin: '50% 100%', animationDuration: `${5 + i * 0.9}s`, animationDelay: `${-i * 1.4}s` }}>
          <rect x="-2" y="-4" width="4" height="16" rx="2" fill="#70452F" />
          <path d="M0 -30 C14 -30 18 -10 10 -4 C4 0 -4 0 -10 -4 C-18 -10 -14 -30 0 -30Z" fill={color} stroke={INK} strokeWidth="1.6" />
        </g>
      </motion.g>
    </g>
  );
}

// Nearest layer: front hill, trees that grow as the air clears, and flowers that bloom at the very end.
export function NearLayer({ style, clean }) {
  const grow = useTransform(clean, [0, 1], [0.7, 1.06]);
  const sprout = useTransform(clean, [0.4, 0.9], [0, 1]);
  const bloom = useTransform(clean, [0.7, 1], [0, 1]);
  return (
    <motion.svg viewBox="0 0 400 220" preserveAspectRatio="xMidYMax slice" className={LAYER} style={{ ...style, scale: 1.1 }} aria-hidden>
      <path d="M-20 178 C60 150 150 166 230 182 C300 196 360 170 420 176 V230 H-20Z" fill="#71865A" stroke={INK} strokeWidth="1.8" />
      <Tree x={170} y={170} s={1.1} grow={grow} i={0} />
      <Tree x={205} y={176} s={0.85} color="#87905B" grow={grow} i={1} />
      <Tree x={340} y={168} s={1} grow={grow} i={2} />
      <Tree x={262} y={184} s={0.8} color="#87905B" grow={sprout} i={3} />
      <Tree x={372} y={174} s={0.7} grow={sprout} i={4} />
      {[[150, 190, '#D9653F'], [236, 198, '#F2B25C'], [300, 188, '#fff'], [118, 180, '#F2B25C'], [356, 192, '#D9653F']].map(([x, y, c], i) => (
        <g key={x} transform={`translate(${x} ${y})`}>
          <motion.g style={{ scale: bloom, originX: 0.5, originY: 1 }}>
            <line x1="0" y1="0" x2="0" y2="8" stroke="#3F684B" strokeWidth="1.6" strokeLinecap="round" />
            <circle r="3.2" fill={c} stroke={INK} strokeWidth="1.1" className="animate-floaty" style={{ animationDelay: `${-i * 0.7}s` }} />
          </motion.g>
        </g>
      ))}
    </motion.svg>
  );
}

// Air itself: pollen and leaves when clean, drifting haze and soot when smoggy.
export function Atmosphere({ clean, smog, light }) {
  const veil = useTransform(smog, (v) => v * 0.4);
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      <motion.div className="absolute inset-0" style={{ opacity: clean }}>
        <Motes items={light ? POLLEN.slice(0, 5) : POLLEN} color="#F2B25C" />
        <Motes items={POLLEN.slice(0, 3).map(([l, t, , dx, dy, d, dl]) => [l + 8, t - 30, 8, dx * 2.4, -dy * 0.5, d + 4, dl - 2])} color="#87905B" round={false} />
      </motion.div>
      <motion.div className="absolute inset-0" style={{ opacity: smog }}>
        <div className="absolute left-[-10%] top-[30%] h-[26%] w-[75%] animate-haze rounded-full bg-[#8C847C]/50 blur-2xl" />
        <div className="absolute right-[-10%] top-[52%] h-[22%] w-[70%] animate-haze rounded-full bg-[#9C9289]/50 blur-2xl" style={{ animationDuration: '23s', animationDelay: '-9s' }} />
        <Motes items={light ? SOOT.slice(0, 4) : SOOT} color="rgba(70,62,56,.55)" />
      </motion.div>
      <motion.div className="absolute inset-0 bg-[#8C847C]" style={{ opacity: veil }} />
    </div>
  );
}
