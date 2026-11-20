import type { CSSProperties, ReactNode } from 'react';
import './reading-circle.css';

const INK = '#151515';
const BACKDROP = '#efe6d6';
const TABLE = '#fbf7ef';
const TABLE_EDGE = '#dccdb3';
const PAPER = '#fffdf8';
const BLUE = '#2f6fe4';
const LAVENDER = '#c9bcf6';
const LAVENDER_LINE = '#9d8aea';
const MUSTARD = '#d8a838';
const ORANGE = '#ef8a4c';
const RED = '#e2452f';
const LIPS = '#d43f2c';

const BACKDROP_PATH =
  'M 262 46 C 380 42 484 120 492 252 C 500 384 430 522 278 532 C 136 542 30 462 26 320 C 20 178 132 50 262 46 Z';
const TABLE_PATH =
  'M 68 394 C 78 350 180 330 268 331 C 362 333 454 352 460 398 C 466 446 372 480 262 480 C 148 480 60 446 68 394 Z';
const TORSO = 'M -44 20 C -45 6 -32 0 -12 -2 L 12 -2 C 32 0 45 6 44 20 L 50 140 L -50 140 Z';
const NECK = 'M -6 -24 L 6 -24 L 7 2 L -7 2 Z';
// Heads nod and tilt around the top of the neck.
const HEAD_PIVOT: CSSProperties = { transformOrigin: '0px -18px' };

export function ReadingCircle({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 520 560"
      className={`reading-circle ${className ?? ''}`}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <clipPath id="rc-backdrop">
          <path d={BACKDROP_PATH} />
        </clipPath>
        <pattern id="rc-speckle" width="11" height="11" patternUnits="userSpaceOnUse">
          <rect width="11" height="11" fill={BLUE} />
          <path
            d="M 2 3 l 2.5 -1 M 7.5 8.5 l 2.5 -1"
            stroke={PAPER}
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        </pattern>
        <pattern id="rc-grid" width="9" height="9" patternUnits="userSpaceOnUse">
          <rect width="9" height="9" fill={LAVENDER} />
          <path d="M 0 0.6 H 9 M 0.6 0 V 9" stroke={LAVENDER_LINE} strokeWidth="1.2" />
        </pattern>
        <pattern id="rc-stripes" width="8" height="8" patternUnits="userSpaceOnUse">
          <rect width="8" height="8" fill={PAPER} />
          <rect y="5" width="8" height="2.2" fill={INK} />
        </pattern>
        <radialGradient id="rc-glow">
          <stop offset="0" stopColor="#fff6d8" stopOpacity="0.9" />
          <stop offset="1" stopColor="#fff6d8" stopOpacity="0" />
        </radialGradient>
      </defs>

      <path d={BACKDROP_PATH} fill={BACKDROP} />

      <g clipPath="url(#rc-backdrop)">
        <g transform="translate(118 168)">
          <path className="rc-spin" d={starPath(8, 22, 10)} fill={MUSTARD} />
        </g>
        <Bookshelf />
        <ellipse className="rc-glow" cx="262" cy="200" rx="130" ry="80" fill="url(#rc-glow)" />
        <PendantLamp />

        <ReaderBody />
        <SpeakerBody />
        <ListenerBody />

        <path d={TABLE_PATH} transform="translate(0 10)" fill={TABLE_EDGE} />
        <path d={TABLE_PATH} fill={TABLE} />
        <TableItems />

        <ReaderArms />
        <SpeakerArms />
        <ListenerArms />

        <FromBehind
          x={150}
          y={462}
          shirt={ORANGE}
          skin="#f1c5a2"
          headClassName="rc-turn"
          hair={
            <>
              <g className="rc-ponytail" style={{ transformOrigin: '0px -4px' }}>
                <path d="M -6 -4 C -14 10 -10 32 1 40 C 9 28 11 10 6 -4 Z" fill="#e2b03a" />
              </g>
              <ellipse rx="17" ry="19.5" fill="#f2c94c" />
              <g fill="none" stroke="#c99a2a" strokeWidth="1.3" strokeLinecap="round">
                <path d="M -10 -12 C -6 -4 -3 2 -2 -6" />
                <path d="M 10 -12 C 6 -4 3 2 2 -6" />
              </g>
              <rect x="-5.5" y="-7" width="11" height="4.5" rx="2" fill={BLUE} />
            </>
          }
        />
        <FromBehind
          x={384}
          y={466}
          shirt="url(#rc-stripes)"
          skin="#7a4a2e"
          headClassName="rc-tilt"
          hair={
            <g fill={INK}>
              <ellipse rx="17.5" ry="20" />
              <circle cx="-12" cy="-14" r="8" />
              <circle cx="0" cy="-19" r="8.5" />
              <circle cx="12" cy="-14" r="8" />
              <circle cx="-16" cy="-2" r="7" />
              <circle cx="16" cy="-2" r="7" />
              <circle cx="-13" cy="10" r="7" />
              <circle cx="13" cy="10" r="7" />
            </g>
          }
        />

      </g>
    </svg>
  );
}

function PendantLamp() {
  return (
    <g className="rc-lamp" style={{ transformOrigin: '262px 40px' }}>
      <path d="M 262 40 L 262 124" stroke={INK} strokeWidth="1.6" />
      <path d="M 232 152 C 234 128 290 128 292 152 Z" fill={LAVENDER} />
      <path d="M 232 152 L 292 152" stroke={LAVENDER_LINE} strokeWidth="2" />
      <ellipse cx="262" cy="155" rx="8" ry="4" fill="#fff6d8" />
    </g>
  );
}

function Bookshelf() {
  return (
    <g transform="translate(398 174)">
      <rect x="-15" y="-40" width="9" height="40" rx="1.5" fill={RED} />
      <rect x="-5" y="-46" width="12" height="46" rx="1.5" fill={INK} />
      <path d="M -1 -38 L 3 -38 M -1 -10 L 3 -10" stroke={PAPER} strokeWidth="1.4" />
      <rect x="8" y="-38" width="8" height="38" rx="1.5" fill={MUSTARD} />
      <rect x="17" y="-43" width="10" height="43" rx="1.5" fill={LAVENDER} />
      <rect x="33" y="-38" width="9" height="38" rx="1.5" fill={BLUE} transform="rotate(14 33 0)" />
      <rect x="-26" y="0" width="80" height="6" rx="1" fill={BLUE} />
    </g>
  );
}

function TableItems() {
  return (
    <>
      <g transform="translate(222 388)">
        <path d="M -50 14 L 0 22 L 50 14 L 48 19 L 0 27 L -48 19 Z" fill={RED} />
        <path d="M 0 -2 C -12 -8 -28 -9 -44 -6 L -48 14 C -32 11 -14 13 0 21 Z" fill={PAPER} />
        <path d="M 0 -2 C 12 -8 28 -9 44 -6 L 48 14 C 32 11 14 13 0 21 Z" fill={PAPER} />
        <path d="M 0 -2 L 0 21" stroke={INK} strokeWidth="1.2" />
        <g stroke={INK} strokeWidth="2.2" strokeLinecap="round">
          <path d="M -38 -2 L -10 0" />
          <path d="M -39 4 L -12 6" />
          <path d="M -40 10 L -20 11" />
          <path d="M 10 0 L 38 -2" />
          <path d="M 12 6 L 30 5" />
        </g>
      </g>

      <g transform="translate(300 414)">
        <ellipse cx="0" cy="4" rx="38" ry="5" fill={TABLE_EDGE} />
        <rect x="-32" y="-8" width="64" height="11" rx="2" fill={RED} />
        <rect x="-28" y="-5" width="56" height="2" fill={PAPER} />
        <rect x="-27" y="-19" width="56" height="11" rx="2" fill={MUSTARD} />
        <rect x="-30" y="-30" width="54" height="11" rx="2" fill={INK} />
        <rect x="-27" y="-26" width="48" height="2" fill={PAPER} />
        <rect x="-23" y="-41" width="46" height="11" rx="2" fill={LAVENDER} />
      </g>

      <g transform="translate(192 442)">
        <ellipse cx="0" cy="5" rx="16" ry="4" fill={TABLE_EDGE} />
        <path d="M 9 -12 C 18 -12 18 0 9 0" fill="none" stroke={PAPER} strokeWidth="3.5" />
        <path d="M 9 -12 C 18 -12 18 0 9 0" fill="none" stroke={INK} strokeWidth="1" />
        <path d="M -11 -18 L 11 -18 L 9 4 L -9 4 Z" fill={PAPER} stroke={INK} strokeWidth="1.2" />
        <rect x="-10.4" y="-10" width="20.8" height="5" fill={BLUE} />
        <Steam y={-22} />
      </g>

      <g transform="translate(262 452) rotate(-8)">
        <rect x="-26" y="-2.5" width="46" height="5" fill={MUSTARD} />
        <rect x="20" y="-2.5" width="6" height="5" fill={RED} />
        <path d="M -26 -2.5 L -34 0 L -26 2.5 Z" fill={INK} />
      </g>
    </>
  );
}

function Steam({ y }: { y: number }) {
  return (
    <g fill="none" stroke={INK} strokeWidth="1.2" strokeLinecap="round" opacity="0.5">
      <path className="rc-steam" d={`M -3 ${y} C -7 ${y - 6} 1 ${y - 10} -3 ${y - 16}`} />
      <path
        className="rc-steam"
        style={{ animationDelay: '1.3s' }}
        d={`M 4 ${y} C 0 ${y - 6} 8 ${y - 10} 4 ${y - 16}`}
      />
    </g>
  );
}

function Face({
  skin,
  talking = false,
  beard = false,
  gaze = 0,
  blinkDelay = '0s',
}: {
  skin: string;
  talking?: boolean;
  beard?: boolean;
  gaze?: number;
  blinkDelay?: string;
}) {
  return (
    <>
      <ellipse cx="-16" cy="1" rx="3" ry="5" fill={skin} />
      <ellipse cx="16" cy="1" rx="3" ry="5" fill={skin} />
      <ellipse rx="16" ry="19" fill={skin} />
      <g className="rc-blink" style={{ animationDelay: blinkDelay }}>
        <ellipse cx="-6" cy={-1 + gaze} rx="1.8" ry="2.4" fill={INK} />
        <ellipse cx="6" cy={-1 + gaze} rx="1.8" ry="2.4" fill={INK} />
      </g>
      <g fill="none" stroke={INK} strokeWidth="1.4" strokeLinecap="round">
        <path d="M -9.5 -7 Q -6 -9.5 -2.5 -7.5" />
        <path d="M 2.5 -7.5 Q 6 -9.5 9.5 -7" />
        <path d="M 0.5 0 Q -2.5 6 1 7" opacity="0.55" />
      </g>
      {beard && (
        <path
          d="M -15.5 3 C -15 15 -8 20.5 0 20.5 C 8 20.5 15 15 15.5 3 C 13 8 9 9.5 5 9 C 2 8.6 -2 8.6 -5 9 C -9 9.5 -13 8 -15.5 3 Z"
          fill={INK}
        />
      )}
      {talking ? (
        <ellipse className="rc-talk" cx="0" cy="11.5" rx="3.4" ry="2.4" fill={LIPS} />
      ) : (
        <path d="M -4 10.5 Q 0 14 4 10.5 Q 0 11.8 -4 10.5 Z" fill={LIPS} />
      )}
    </>
  );
}

type BodyProps = {
  x: number;
  y: number;
  skin: string;
  shirt: string;
  headClassName?: string;
  head: ReactNode;
  children?: ReactNode;
};

function SeatedBody({ x, y, skin, shirt, headClassName, head, children }: BodyProps) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d={NECK} fill={skin} />
      <path d={TORSO} fill={shirt} />
      {children}
      <g className={headClassName} style={HEAD_PIVOT}>
        <g transform="translate(0 -40)">{head}</g>
      </g>
    </g>
  );
}

function Sleeve({ d, shirt }: { d: string; shirt: string }) {
  return <path d={d} fill="none" stroke={shirt} strokeWidth="15" strokeLinecap="round" />;
}

function Hand({ x, y, skin, rotate = 0 }: { x: number; y: number; skin: string; rotate?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate})`}>
      <ellipse rx="7" ry="6" fill={skin} />
      <path
        d="M -3 -2 L 3 -2 M -3 1.5 L 3 1.5"
        stroke={INK}
        strokeWidth="1"
        strokeLinecap="round"
        opacity="0.6"
      />
    </g>
  );
}

const READER = { x: 150, y: 272, skin: '#e9b48a' };

/** Back left: reads aloud from the book he holds up while a page turns. */
function ReaderBody() {
  return (
    <SeatedBody
      {...READER}
      shirt="url(#rc-speckle)"
      headClassName="rc-nod-slow"
      head={
        <>
          <Face skin={READER.skin} beard gaze={1} blinkDelay="0.6s" />
          <path
            d="M -16.5 -4 C -18 -18 -10 -24.5 0 -24 C 11 -24 18 -17 16.5 -4 C 15 -10 11 -13 4 -13.5 C -4 -14 -12 -11 -16.5 -4 Z"
            fill={INK}
          />
        </>
      }
    >
      <path d="M -10 -2 C -6 6 6 6 10 -2" fill="none" stroke={PAPER} strokeWidth="2" />
    </SeatedBody>
  );
}

function ReaderArms() {
  const { x, y, skin } = READER;
  return (
    <g transform={`translate(${x} ${y})`}>
      <Sleeve d="M -40 16 C -50 36 -54 56 -48 66 C -44 70 -40 62 -36 54" shirt="url(#rc-speckle)" />
      <Sleeve d="M 40 16 C 50 36 54 56 48 66 C 44 70 40 62 36 54" shirt="url(#rc-speckle)" />
      <rect x="-42" y="8" width="84" height="52" rx="3" fill={INK} />
      <path d="M -1 12 C -12 8 -26 8 -38 11 L -38 54 C -26 51 -12 51 -1 55 Z" fill={PAPER} />
      <path d="M 1 12 C 12 8 26 8 38 11 L 38 54 C 26 51 12 51 1 55 Z" fill={PAPER} />
      <g stroke={INK} strokeWidth="2.4" strokeLinecap="round">
        <path d="M -32 20 L -8 19" />
        <path d="M -32 27 L -8 26" />
        <path d="M -32 34 L -14 33" />
        <path d="M 8 19 L 32 20" />
        <path d="M 8 26 L 26 27" />
      </g>
      <path
        className="rc-page-flip"
        style={{ transformOrigin: '0px 33px' }}
        d="M 1 12 C 12 8 26 8 38 11 L 38 54 C 26 51 12 51 1 55 Z"
        fill="#f1eadc"
      />
      <Hand x={-36} y={52} skin={skin} rotate={-20} />
      <Hand x={36} y={52} skin={skin} rotate={20} />
    </g>
  );
}

const SPEAKER = { x: 262, y: 258, skin: '#f3cfb3' };

/** Back centre: leads the discussion, gesturing with one hand. */
function SpeakerBody() {
  return (
    <SeatedBody
      {...SPEAKER}
      shirt="url(#rc-grid)"
      headClassName="rc-tilt"
      head={
        <>
          <path d="M -20.5 -2 C -23 -27 23 -27 20.5 -2 L 21.5 17 C 12 20 -12 20 -21.5 17 Z" fill={INK} />
          <Face skin={SPEAKER.skin} talking blinkDelay="1.8s" />
          <path d="M -17 -4 C -18 -23 18 -23 17 -4 L 16 -8 C 6 -10 -6 -10 -16 -8 Z" fill={INK} />
        </>
      }
    >
      <path d="M -11 -2 L 0 10 L 11 -2" fill="none" stroke={LAVENDER_LINE} strokeWidth="2" />
    </SeatedBody>
  );
}

function SpeakerArms() {
  const { x, y, skin } = SPEAKER;
  return (
    <g transform={`translate(${x} ${y})`}>
      <Sleeve d="M -40 16 C -52 42 -56 72 -46 88 C -38 98 -26 100 -16 98" shirt="url(#rc-grid)" />
      <Hand x={-12} y={98} skin={skin} rotate={10} />
      <Sleeve d="M 40 16 C 50 38 52 66 48 84" shirt="url(#rc-grid)" />
      <g className="rc-gesture" style={{ transformOrigin: '48px 84px' }}>
        <Sleeve d="M 48 84 C 52 68 54 54 54 44" shirt="url(#rc-grid)" />
        <g transform="translate(55 34) rotate(8)">
          <path d="M -6 6 C -8 -2 -7 -10 -4 -12 L 5 -12 C 7 -8 7 0 6 6 Z" fill={skin} />
          <path d="M -2 -12 L -2 -5 M 1.5 -12 L 1.5 -5" stroke={INK} strokeWidth="1" opacity="0.6" />
        </g>
      </g>
    </g>
  );
}

const LISTENER = { x: 372, y: 272, skin: '#c68456' };

/** Back right: listens with a warm cup in her hands, nodding along. */
function ListenerBody() {
  return (
    <SeatedBody
      {...LISTENER}
      shirt={MUSTARD}
      headClassName="rc-nod"
      head={
        <>
          <circle cx="3" cy="-25" r="8.5" fill="#a8401f" />
          <Face skin={LISTENER.skin} blinkDelay="3.1s" />
          <path d="M -17 1 C -19 -24 19 -24 17 1 C 14 -9 4 -13 -6 -12 C -12 -11 -15 -6 -17 1 Z" fill="#a8401f" />
          <g fill="none" stroke={INK} strokeWidth="1.2">
            <circle cx="-6" cy="-1" r="5" />
            <circle cx="6" cy="-1" r="5" />
            <path d="M -1 -1.5 L 1 -1.5" />
          </g>
        </>
      }
    >
      <g fill="none" stroke={INK} strokeWidth="1.2" strokeLinecap="round" opacity="0.7">
        <path d="M -10 -2 C -6 5 6 5 10 -2" />
        <path d="M -22 30 C -20 40 -20 48 -22 56" />
        <path d="M 22 30 C 20 40 20 48 22 56" />
      </g>
    </SeatedBody>
  );
}

function ListenerArms() {
  const { x, y, skin } = LISTENER;
  return (
    <g transform={`translate(${x} ${y})`}>
      <Sleeve d="M -40 16 C -50 42 -50 72 -38 86 C -30 94 -20 96 -14 94" shirt={MUSTARD} />
      <Sleeve d="M 40 16 C 50 42 50 72 38 86 C 30 94 20 96 14 94" shirt={MUSTARD} />
      <g fill="none" stroke={INK} strokeWidth="1.2" strokeLinecap="round" opacity="0.7">
        <path d="M -48 58 L -42 62" />
        <path d="M 48 58 L 42 62" />
      </g>
      <path d="M 9 80 C 17 80 17 92 9 92" fill="none" stroke={ORANGE} strokeWidth="3.5" />
      <rect x="-10" y="76" width="20" height="22" rx="3" fill={ORANGE} />
      <Steam y={70} />
      <Hand x={-11} y={90} skin={skin} rotate={-70} />
      <Hand x={11} y={92} skin={skin} rotate={70} />
    </g>
  );
}

function FromBehind({
  x,
  y,
  shirt,
  skin,
  hair,
  headClassName,
}: {
  x: number;
  y: number;
  shirt: string;
  skin: string;
  hair: ReactNode;
  headClassName: string;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(1.08)`}>
      <path d={NECK} fill={skin} />
      <path d={TORSO} fill={shirt} />
      <g fill="none" stroke={INK} strokeWidth="1.4" strokeLinecap="round" opacity="0.35">
        <path d="M -34 34 C -36 60 -38 90 -38 140" />
        <path d="M 34 34 C 36 60 38 90 38 140" />
      </g>
      <g className={headClassName} style={HEAD_PIVOT}>
        <g transform="translate(0 -40)">
          <ellipse cx="-16.5" cy="2" rx="3" ry="5" fill={skin} />
          <ellipse cx="16.5" cy="2" rx="3" ry="5" fill={skin} />
          {hair}
        </g>
      </g>
    </g>
  );
}

function starPath(points: number, outer: number, inner: number) {
  const vertices = Array.from({ length: points * 2 }, (_, i) => {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = (Math.PI / points) * i - Math.PI / 2;
    return `${(Math.cos(angle) * radius).toFixed(2)} ${(Math.sin(angle) * radius).toFixed(2)}`;
  });
  return `M ${vertices.join(' L ')} Z`;
}
