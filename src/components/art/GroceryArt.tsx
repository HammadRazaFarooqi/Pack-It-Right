import React from 'react';
import Svg, {
  Circle,
  Defs,
  RadialGradient,
  Stop,
  Ellipse,
  G,
  Line,
  Path,
  Polygon,
  Rect,
  Text as SvgText,
} from 'react-native-svg';
import { getGrocerySpec } from '../../domain/catalog';
import { Orientation } from '../../domain/types';

interface GroceryArtProps {
  specId: string;
  orientation?: Orientation;
  width?: number | string;
  height?: number | string;
  showShadow?: boolean;
  isDragging?: boolean;
}

export const GroceryArt = React.memo(function GroceryArt({
  specId,
  orientation = 'upright',
  width = '100%',
  height = '100%',
  showShadow = true,
  isDragging = false,
}: GroceryArtProps) {
  const spec = getGrocerySpec(specId);
  const fp =
    orientation === 'rotated' && spec.footprints.rotated
      ? spec.footprints.rotated
      : spec.footprints.upright;

  const vw = fp.width * 100;
  const vh = fp.height * 100;

  return (
    <Svg width={width} height={height} viewBox={`0 0 ${vw} ${vh}`}>
      {showShadow && (
        <>
          <Defs>
            <RadialGradient id="groceryContactShadow" cx="50%" cy="50%" rx="50%" ry="50%">
              <Stop offset="0%" stopColor="#21180f" stopOpacity={isDragging ? 0.40 : 0.56} />
              <Stop offset="100%" stopColor="#21180f" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Ellipse cx={vw / 2} cy={vh - 10} rx={vw * 0.48} ry={10}
            fill="url(#groceryContactShadow)" />
        </>
      )}

      {renderGroceryArtwork(specId, orientation, vw, vh)}
    </Svg>
  );
});

function renderGroceryArtwork(
  specId: string,
  orientation: Orientation,
  vw: number,
  vh: number,
): React.ReactNode {
  switch (specId) {
    case 'milk_carton':
      return (
        <G>
          <Polygon
            points="74,44 92,36 92,184 74,193"
            fill="#d8e3ee"
            stroke="#2d3a4a"
            strokeWidth={2}
            strokeLinejoin="round"
          />
          <Polygon
            points="10,44 74,44 74,193 10,193"
            fill="#f7f4eb"
            stroke="#2d3a4a"
            strokeWidth={2}
            strokeLinejoin="round"
          />
          <Rect x={11} y={72} width={62} height={58} fill="#2b6cb0" />
          <Polygon points="74,72 91,64 91,122 74,130" fill="#1e4e8c" opacity={0.75} />
          <Polygon
            points="10,44 42,16 74,44"
            fill="#edf2f7"
            stroke="#2d3a4a"
            strokeWidth={2}
            strokeLinejoin="round"
          />
          <Polygon
            points="42,16 62,10 92,36 74,44"
            fill="#cbd5e1"
            stroke="#2d3a4a"
            strokeWidth={2}
            strokeLinejoin="round"
          />
          <Polygon
            points="42,16 42,7 62,2 62,10"
            fill="#e2e8f0"
            stroke="#2d3a4a"
            strokeWidth={1.8}
            strokeLinejoin="round"
          />
          <Ellipse
            cx={64}
            cy={24}
            rx={8}
            ry={5}
            fill="#2b6cb0"
            stroke="#1a365d"
            strokeWidth={1.5}
          />
          <Circle cx={42} cy={96} r={14} fill="#ffffff" opacity={0.92} />
          <Path d="M36 99 C36 91, 48 91, 48 99 C48 104, 36 104, 36 99 Z" fill="#2b6cb0" />
          <SvgText
            x={42}
            y={123}
            textAnchor="middle"
            fontSize={8.5}
            fontWeight="700"
            fill="#ffffff"
          >
            WHOLE MILK
          </SvgText>
          <SvgText
            x={42}
            y={148}
            textAnchor="middle"
            fontSize={7}
            fontWeight="600"
            fill="#2d3a4a"
          >
            VALLEY DAIRY
          </SvgText>
          <Path
            d="M42 162 L42 178 M37 167 L42 162 L47 167"
            stroke="#2b6cb0"
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </G>
      );

    case 'egg_carton':
      return (
        <G>
          <Path
            d="M16,44 L34,12 Q100,8 172,12 L184,44 Z"
            fill="#d9c6a5"
            stroke="#5c4932"
            strokeWidth={2}
            strokeLinejoin="round"
          />
          <Rect x={44} y={19} width={112} height={16} rx={3} fill="#c7b089" opacity={0.7} />
          <SvgText
            x={100}
            y={30}
            textAnchor="middle"
            fontSize={8.5}
            fontWeight="700"
            fill="#4a3822"
          >
            FARM FRESH EGGS
          </SvgText>
          <Polygon
            points="14,44 186,44 192,62 8,62"
            fill="#b89f78"
            stroke="#5c4932"
            strokeWidth={2}
            strokeLinejoin="round"
          />
          {[32, 58, 84, 114, 140, 166].map((cx, i) => (
            <G key={i}>
              <Ellipse
                cx={cx}
                cy={45}
                rx={12}
                ry={15}
                fill={i % 2 === 0 ? '#f6e7cf' : '#edd5b4'}
                stroke="#8a6c46"
                strokeWidth={1.4}
              />
              <Ellipse cx={cx - 3} cy={40} rx={4} ry={5.5} fill="#ffffff" opacity={0.5} />
            </G>
          ))}
          <Path
            d="M8,54 L192,54 L184,88 Q100,92 16,88 Z"
            fill="#cbb38d"
            stroke="#5c4932"
            strokeWidth={2}
            strokeLinejoin="round"
          />
          {[32, 58, 84, 114, 140, 166].map((cx, i) => (
            <Path
              key={i}
              d={`M${cx - 8} 60 Q${cx} 68 ${cx + 8} 60`}
              fill="none"
              stroke="#8a6c46"
              strokeWidth={1.2}
              opacity={0.65}
            />
          ))}
          <Rect x={44} y={54} width={12} height={8} rx={2} fill="#a18862" stroke="#5c4932" strokeWidth={1.2} />
          <Rect x={144} y={54} width={12} height={8} rx={2} fill="#a18862" stroke="#5c4932" strokeWidth={1.2} />
        </G>
      );

    case 'bread_loaf':
      return (
        <G>
          <Path
            d="M168,46 L192,34 L194,68 L168,58 Z"
            fill="#ffffff"
            fillOpacity={0.45}
            stroke="#8b7355"
            strokeWidth={1.5}
          />
          <Rect x={165} y={42} width={6} height={20} rx={2} fill="#c53030" />
          <Path
            d="M16,66 C14,34 38,20 92,20 C148,20 170,34 168,66 L165,86 Q92,90 19,86 Z"
            fill="#d68c45"
            stroke="#6e3f16"
            strokeWidth={2}
            strokeLinejoin="round"
          />
          <Path
            d="M24,48 C34,26 60,22 92,22 C126,22 152,28 160,48 C134,54 54,54 24,48 Z"
            fill="#b76623"
            opacity={0.7}
          />
          <Path d="M52,32 Q64,38 72,30" stroke="#f7e3c3" strokeWidth={2.5} strokeLinecap="round" fill="none" opacity={0.75} />
          <Path d="M84,30 Q96,37 104,29" stroke="#f7e3c3" strokeWidth={2.5} strokeLinecap="round" fill="none" opacity={0.75} />
          <Path d="M116,32 Q128,38 136,30" stroke="#f7e3c3" strokeWidth={2.5} strokeLinecap="round" fill="none" opacity={0.75} />
          <Rect x={52} y={48} width={76} height={28} rx={4} fill="#fffaf0" fillOpacity={0.92} stroke="#c53030" strokeWidth={1.5} />
          <SvgText x={90} y={61} textAnchor="middle" fontSize={8} fontWeight="700" fill="#9b2c2c">
            STONE OVEN
          </SvgText>
          <SvgText x={90} y={71} textAnchor="middle" fontSize={7} fontWeight="600" fill="#4a3822">
            SOURDOUGH
          </SvgText>
          <Path d="M26,42 L48,28 M124,26 L154,44 M30,72 L46,82" stroke="#ffffff" strokeWidth={2} strokeLinecap="round" opacity={0.55} />
          <Path
            d="M13,64 C11,32 36,16 92,16 C149,16 173,32 171,64 L168,88 Q92,93 16,88 Z"
            fill="#ffffff"
            fillOpacity={0.16}
            stroke="#a0aec0"
            strokeWidth={1.2}
          />
        </G>
      );

    case 'apples_bag':
      return (
        <G>
          <Polygon
            points="18,46 182,46 190,62 10,62"
            fill="#8f6b47"
            stroke="#4a341e"
            strokeWidth={2}
            strokeLinejoin="round"
          />
          {[
            { cx: 42, cy: 42, rx: 19, ry: 18, c1: '#d93829', c2: '#9e1c13', rot: -8 },
            { cx: 78, cy: 38, rx: 20, ry: 19, c1: '#e05a2b', c2: '#b32815', rot: 6 },
            { cx: 118, cy: 41, rx: 19, ry: 18, c1: '#c82b24', c2: '#8a1410', rot: -4 },
            { cx: 155, cy: 40, rx: 19, ry: 19, c1: '#d64527', c2: '#961e12', rot: 9 },
          ].map((a, idx) => (
            <G key={idx} rotation={a.rot} origin={`${a.cx}, ${a.cy}`}>
              <Ellipse cx={a.cx} cy={a.cy} rx={a.rx} ry={a.ry} fill={a.c1} stroke="#5c130d" strokeWidth={1.6} />
              <Path d={`M${a.cx} ${a.cy + 2} A${a.rx} ${a.ry} 0 0 0 ${a.cx + a.rx - 2} ${a.cy}`} fill={a.c2} opacity={0.45} />
              <Ellipse cx={a.cx - 6} cy={a.cy - 6} rx={5} ry={3.5} fill="#ffd9cc" opacity={0.55} />
              <Path
                d={`M${a.cx} ${a.cy - a.ry + 3} Q${a.cx + 2} ${a.cy - a.ry - 6} ${a.cx + 5} ${a.cy - a.ry - 7}`}
                stroke="#4a341e"
                strokeWidth={2.2}
                strokeLinecap="round"
                fill="none"
              />
              {idx % 2 === 0 && (
                <Ellipse
                  cx={a.cx + 8}
                  cy={a.cy - a.ry - 1}
                  rx={6}
                  ry={3}
                  fill="#4b8b3b"
                  stroke="#2d5a22"
                  strokeWidth={1}
                  rotation={-18}
                  origin={`${a.cx + 8}, ${a.cy - a.ry - 1}`}
                />
              )}
            </G>
          ))}
          <Polygon
            points="10,54 190,54 180,90 20,90"
            fill="#c9a574"
            stroke="#5a3f22"
            strokeWidth={2}
            strokeLinejoin="round"
          />
          <Rect x={64} y={61} width={72} height={20} rx={3} fill="#faf5eb" stroke="#5a3f22" strokeWidth={1.2} />
          <SvgText x={100} y={74} textAnchor="middle" fontSize={8} fontWeight="700" fill="#2f6627">
            ORCHARD APPLES
          </SvgText>
        </G>
      );

    case 'cereal_box':
      if (orientation === 'rotated') {
        return (
          <G>
            <Polygon points="14,22 30,12 192,12 178,22" fill="#f6d56b" stroke="#5c4212" strokeWidth={2} strokeLinejoin="round" />
            <Polygon points="178,22 192,12 192,80 178,92" fill="#d99a26" stroke="#5c4212" strokeWidth={2} strokeLinejoin="round" />
            <Rect x={14} y={22} width={164} height={70} rx={3} fill="#eab338" stroke="#5c4212" strokeWidth={2} />
            <Rect x={26} y={30} width={140} height={54} rx={2} fill="#fffbeb" opacity={0.92} />
            <Circle cx={54} cy={57} r={17} fill="#c05621" />
            <Circle cx={54} cy={57} r={11} fill="#fbd38d" />
            <SvgText x={116} y={52} textAnchor="middle" fontSize={11} fontWeight="800" fill="#744210">
              HARVEST
            </SvgText>
            <SvgText x={116} y={67} textAnchor="middle" fontSize={9} fontWeight="700" fill="#c05621">
              OAT RINGS
            </SvgText>
          </G>
        );
      }
      return (
        <G>
          <Polygon points="12,24 28,12 90,12 76,24" fill="#f6d56b" stroke="#5c4212" strokeWidth={2} strokeLinejoin="round" />
          <Polygon points="76,24 90,12 90,178 76,192" fill="#d99a26" stroke="#5c4212" strokeWidth={2} strokeLinejoin="round" />
          <Rect x={12} y={24} width={64} height={168} rx={3} fill="#eab338" stroke="#5c4212" strokeWidth={2} />
          <Rect x={18} y={36} width={52} height={142} rx={3} fill="#fffbeb" opacity={0.94} />
          <SvgText x={44} y={58} textAnchor="middle" fontSize={9.5} fontWeight="800" fill="#744210">
            HARVEST
          </SvgText>
          <SvgText x={44} y={72} textAnchor="middle" fontSize={8} fontWeight="700" fill="#c05621">
            OAT RINGS
          </SvgText>
          <Circle cx={44} cy={112} r={18} fill="#c05621" />
          <Ellipse cx={44} cy={112} rx={13} ry={11} fill="#fbd38d" />
          <Circle cx={40} cy={110} r={2.5} fill="#b7791f" />
          <Circle cx={48} cy={113} r={2.5} fill="#b7791f" />
          <SvgText x={44} y={158} textAnchor="middle" fontSize={7} fontWeight="700" fill="#5c4212">
            WHOLE GRAIN
          </SvgText>
        </G>
      );

    case 'pasta_box':
      if (orientation === 'rotated') {
        return (
          <G>
            <Polygon points="14,20 28,10 88,10 76,20" fill="#4267b2" stroke="#1e325c" strokeWidth={2} strokeLinejoin="round" />
            <Polygon points="76,20 88,10 88,180 76,192" fill="#233d73" stroke="#1e325c" strokeWidth={2} strokeLinejoin="round" />
            <Rect x={14} y={20} width={62} height={172} rx={2} fill="#2f5496" stroke="#1e325c" strokeWidth={2} />
            <Rect x={24} y={56} width={42} height={72} rx={4} fill="#f6d55c" stroke="#1e325c" strokeWidth={1.5} />
            <Line x1={33} y1={68} x2={38} y2={112} stroke="#d99a26" strokeWidth={5} strokeLinecap="round" />
            <Line x1={46} y1={66} x2={43} y2={114} stroke="#c9881b" strokeWidth={5} strokeLinecap="round" />
            <Line x1={56} y1={70} x2={52} y2={110} stroke="#d99a26" strokeWidth={5} strokeLinecap="round" />
            <SvgText x={45} y={42} textAnchor="middle" fontSize={9} fontWeight="800" fill="#ffffff">
              NAPOLI
            </SvgText>
            <SvgText x={45} y={154} textAnchor="middle" fontSize={8.5} fontWeight="700" fill="#fde68a">
              PENNE
            </SvgText>
          </G>
        );
      }
      return (
        <G>
          <Polygon points="14,22 28,12 190,12 178,22" fill="#4267b2" stroke="#1e325c" strokeWidth={2} strokeLinejoin="round" />
          <Polygon points="178,22 190,12 190,78 178,90" fill="#233d73" stroke="#1e325c" strokeWidth={2} strokeLinejoin="round" />
          <Rect x={14} y={22} width={164} height={68} rx={3} fill="#2f5496" stroke="#1e325c" strokeWidth={2} />
          <Rect x={104} y={32} width={62} height={48} rx={4} fill="#f6d55c" stroke="#1e325c" strokeWidth={1.5} />
          {[116, 130, 144, 156].map((x, i) => (
            <Line key={i} x1={x} y1={38} x2={x - 3} y2={72} stroke="#d4931d" strokeWidth={5} strokeLinecap="round" />
          ))}
          <SvgText x={58} y={50} textAnchor="middle" fontSize={11} fontWeight="800" fill="#ffffff">
            NAPOLI
          </SvgText>
          <SvgText x={58} y={66} textAnchor="middle" fontSize={8.5} fontWeight="700" fill="#fde68a">
            PENNE RIGATE
          </SvgText>
        </G>
      );

    case 'soup_can':
      return (
        <G>
          <Path d="M18,22 L18,84 Q50,95 82,84 L82,22 Z" fill="#e53e3e" stroke="#4a1d1d" strokeWidth={2} strokeLinejoin="round" />
          <Path d="M18,52 L18,82 Q50,92 82,82 L82,52 Q50,60 18,52 Z" fill="#fffaf0" stroke="#4a1d1d" strokeWidth={1.2} />
          <Ellipse cx={50} cy={22} rx={32} ry={9} fill="#cbd5e1" stroke="#475569" strokeWidth={2} />
          <Ellipse cx={50} cy={22} rx={25} ry={6} fill="#94a3b8" />
          <Rect x={26} y={29} width={8} height={53} fill="#ffffff" opacity={0.26} />
          <Circle cx={50} cy={52} r={10} fill="#d69e2e" stroke="#744210" strokeWidth={1.2} />
          <SvgText x={50} y={75} textAnchor="middle" fontSize={8} fontWeight="800" fill="#9b2c2c">
            TOMATO
          </SvgText>
        </G>
      );

    case 'juice_bottle':
      return (
        <G>
          <Rect x={37} y={10} width={26} height={16} rx={3} fill="#dd6b20" stroke="#652b09" strokeWidth={2} />
          <Path d="M38,26 L62,26 L78,58 L78,186 Q50,196 22,186 L22,58 Z" fill="#f6ad3c" stroke="#7b341e" strokeWidth={2} strokeLinejoin="round" />
          <Path d="M29,64 L29,178" stroke="#fefcbf" strokeWidth={6} strokeLinecap="round" opacity={0.5} />
          <Rect x={23} y={88} width={54} height={66} rx={4} fill="#fffaf0" stroke="#c05621" strokeWidth={1.5} />
          <Circle cx={50} cy={114} r={13} fill="#ed8936" />
          <Circle cx={46} cy={110} r={3} fill="#fbd38d" />
          <SvgText x={50} y={140} textAnchor="middle" fontSize={8} fontWeight="800" fill="#9c4221">
            ORANGE
          </SvgText>
          <SvgText x={50} y={149} textAnchor="middle" fontSize={6.5} fontWeight="700" fill="#2f855a">
            100% JUICE
          </SvgText>
        </G>
      );

    case 'watermelon_box':
      return (
        <G>
          <Polygon points="14,34 28,16 284,16 274,34" fill="#a87c4f" stroke="#4a3118" strokeWidth={2} strokeLinejoin="round" />
          <Ellipse cx={150} cy={40} rx={88} ry={28} fill="#2f6f3e" stroke="#1a4323" strokeWidth={2} />
          <Path d="M88,26 Q102,42 88,56 M124,18 Q138,40 124,62 M162,16 Q174,40 162,64 M200,22 Q212,42 200,58" stroke="#1a4323" strokeWidth={5} fill="none" opacity={0.7} />
          <Ellipse cx={130} cy={28} rx={22} ry={7} fill="#68b67b" opacity={0.45} />
          <Rect x={12} y={42} width={276} height={48} rx={3} fill="#cfa472" stroke="#4a3118" strokeWidth={2} />
          <Line x1={12} y1={64} x2={288} y2={64} stroke="#7c542b" strokeWidth={2} />
          <Rect x={92} y={49} width={116} height={32} rx={3} fill="#fffaf0" stroke="#4a3118" strokeWidth={1.4} />
          <SvgText x={150} y={65} textAnchor="middle" fontSize={10} fontWeight="800" fill="#276749">
            MELON CRATE
          </SvgText>
          <SvgText x={150} y={76} textAnchor="middle" fontSize={7} fontWeight="700" fill="#7c542b">
            KEEP LEVEL · 5 LB
          </SvgText>
        </G>
      );

    case 'cracker_box':
      if (orientation === 'rotated') {
        return (
          <G>
            <Polygon points="14,24 28,12 88,12 76,24" fill="#fbd38d" stroke="#744210" strokeWidth={2} strokeLinejoin="round" />
            <Polygon points="76,24 88,12 88,180 76,192" fill="#d69e2e" stroke="#744210" strokeWidth={2} strokeLinejoin="round" />
            <Rect x={14} y={24} width={62} height={168} rx={3} fill="#f6e05e" stroke="#744210" strokeWidth={2} />
            <Rect x={22} y={44} width={46} height={124} rx={3} fill="#fffaf0" />
            <Rect x={33} y={74} width={24} height={24} rx={3} fill="#d69e2e" stroke="#744210" strokeWidth={1.2} />
            <SvgText x={45} y={120} textAnchor="middle" fontSize={8} fontWeight="800" fill="#744210">
              SEA SALT
            </SvgText>
            <SvgText x={45} y={132} textAnchor="middle" fontSize={7} fontWeight="700" fill="#975a16">
              CRACKERS
            </SvgText>
          </G>
        );
      }
      return (
        <G>
          <Polygon points="14,22 28,12 190,12 178,22" fill="#fbd38d" stroke="#744210" strokeWidth={2} strokeLinejoin="round" />
          <Polygon points="178,22 190,12 190,78 178,90" fill="#d69e2e" stroke="#744210" strokeWidth={2} strokeLinejoin="round" />
          <Rect x={14} y={22} width={164} height={68} rx={3} fill="#f6e05e" stroke="#744210" strokeWidth={2} />
          <Rect x={24} y={30} width={144} height={52} rx={3} fill="#fffaf0" />
          <Rect x={36} y={42} width={26} height={26} rx={3} fill="#d69e2e" stroke="#744210" strokeWidth={1.2} />
          <Circle cx={44} cy={50} r={1.5} fill="#744210" />
          <Circle cx={54} cy={50} r={1.5} fill="#744210" />
          <Circle cx={44} cy={60} r={1.5} fill="#744210" />
          <Circle cx={54} cy={60} r={1.5} fill="#744210" />
          <SvgText x={115} y={53} textAnchor="middle" fontSize={10} fontWeight="800" fill="#744210">
            SEA SALT
          </SvgText>
          <SvgText x={115} y={67} textAnchor="middle" fontSize={8.5} fontWeight="700" fill="#975a16">
            CRACKERS
          </SvgText>
        </G>
      );

    case 'yogurt_pack':
      return (
        <G>
          <Polygon points="22,36 90,36 82,88 30,88" fill="#edf2f7" stroke="#2c5282" strokeWidth={2} strokeLinejoin="round" />
          <Ellipse cx={56} cy={36} rx={35} ry={9} fill="#63b3ed" stroke="#2c5282" strokeWidth={2} />
          <Polygon points="110,36 178,36 170,88 118,88" fill="#edf2f7" stroke="#2c5282" strokeWidth={2} strokeLinejoin="round" />
          <Ellipse cx={144} cy={36} rx={35} ry={9} fill="#63b3ed" stroke="#2c5282" strokeWidth={2} />
          <Rect x={16} y={46} width={168} height={28} rx={3} fill="#3182ce" stroke="#1a365d" strokeWidth={1.6} />
          <SvgText x={100} y={63} textAnchor="middle" fontSize={9.5} fontWeight="800" fill="#ffffff">
            ALPINE GREEK YOGURT
          </SvgText>
        </G>
      );

    case 'olive_oil':
      return (
        <G>
          <Rect x={40} y={10} width={20} height={22} rx={2} fill="#d69e2e" stroke="#744210" strokeWidth={1.8} />
          <Path d="M40,32 L60,32 L72,72 L72,186 Q50,194 28,186 L28,72 Z" fill="#386641" stroke="#1b3a22" strokeWidth={2} strokeLinejoin="round" />
          <Rect x={33} y={78} width={34} height={100} rx={4} fill="#6a994e" opacity={0.55} />
          <Path d="M35,76 L35,176" stroke="#d8f3dc" strokeWidth={4} strokeLinecap="round" opacity={0.45} />
          <Rect x={31} y={96} width={38} height={58} rx={3} fill="#fefae0" stroke="#744210" strokeWidth={1.4} />
          <Circle cx={50} cy={114} r={7} fill="#6a994e" />
          <SvgText x={50} y={133} textAnchor="middle" fontSize={7.5} fontWeight="800" fill="#283618">
            OLIVE
          </SvgText>
          <SvgText x={50} y={143} textAnchor="middle" fontSize={7.5} fontWeight="800" fill="#283618">
            OIL
          </SvgText>
        </G>
      );

    case 'ice_cream':
      return (
        <G>
          <Polygon points="22,36 178,36 168,88 32,88" fill="#f7fafc" stroke="#2b6cb0" strokeWidth={2} strokeLinejoin="round" />
          <Rect x={16} y={24} width={168} height={16} rx={4} fill="#63b3ed" stroke="#2b6cb0" strokeWidth={2} />
          <Rect x={44} y={46} width={112} height={32} rx={4} fill="#ebf8ff" stroke="#4299e1" strokeWidth={1.2} />
          <SvgText x={100} y={61} textAnchor="middle" fontSize={9.5} fontWeight="800" fill="#2b6cb0">
            CREAMERY GELATO
          </SvgText>
          <SvgText x={100} y={72} textAnchor="middle" fontSize={7} fontWeight="700" fill="#3182ce">
            KEEP FROZEN
          </SvgText>
          <Circle cx={170} cy={24} r={10} fill="#2b6cb0" stroke="#ffffff" strokeWidth={1.5} />
          <Path d="M170 18 L170 30 M165 21 L175 27 M175 21 L165 27" stroke="#ffffff" strokeWidth={1.6} strokeLinecap="round" />
        </G>
      );

    case 'frozen_peas':
      if (orientation === 'rotated') {
        return (
          <G>
            <Rect x={14} y={20} width={172} height={68} rx={10} fill="#2f855a" stroke="#1c4532" strokeWidth={2} />
            <Rect x={34} y={28} width={132} height={52} rx={6} fill="#ebf8ff" opacity={0.94} />
            <Circle cx={58} cy={54} r={6} fill="#48bb78" />
            <Circle cx={70} cy={48} r={6} fill="#38a169" />
            <Circle cx={68} cy={60} r={6} fill="#68d391" />
            <SvgText x={118} y={51} textAnchor="middle" fontSize={9.5} fontWeight="800" fill="#22543d">
              FROZEN PEAS
            </SvgText>
            <SvgText x={118} y={64} textAnchor="middle" fontSize={7} fontWeight="700" fill="#2b6cb0">
              CHILLED PACK
            </SvgText>
            <Circle cx={172} cy={26} r={10} fill="#2b6cb0" stroke="#ffffff" strokeWidth={1.5} />
            <Path d="M172 20 L172 32 M167 23 L177 29 M177 23 L167 29" stroke="#ffffff" strokeWidth={1.6} strokeLinecap="round" />
          </G>
        );
      }
      return (
        <G>
          <Rect x={14} y={14} width={72} height={174} rx={10} fill="#2f855a" stroke="#1c4532" strokeWidth={2} />
          <Rect x={20} y={34} width={60} height={134} rx={6} fill="#ebf8ff" opacity={0.95} />
          <Circle cx={42} cy={64} r={6} fill="#48bb78" />
          <Circle cx={56} cy={60} r={6} fill="#38a169" />
          <Circle cx={49} cy={73} r={6} fill="#68d391" />
          <SvgText x={50} y={108} textAnchor="middle" fontSize={8.5} fontWeight="800" fill="#22543d">
            FROZEN
          </SvgText>
          <SvgText x={50} y={121} textAnchor="middle" fontSize={9} fontWeight="800" fill="#22543d">
            PEAS
          </SvgText>
          <SvgText x={50} y={148} textAnchor="middle" fontSize={6.5} fontWeight="700" fill="#2b6cb0">
            KEEP COLD
          </SvgText>
          <Circle cx={76} cy={22} r={10} fill="#2b6cb0" stroke="#ffffff" strokeWidth={1.5} />
          <Path d="M76 16 L76 28 M71 19 L81 25 M81 19 L71 25" stroke="#ffffff" strokeWidth={1.6} strokeLinecap="round" />
        </G>
      );

    default:
      return (
        <Rect
          x={8}
          y={8}
          width={vw - 16}
          height={vh - 16}
          rx={8}
          fill="#cbd5e1"
          stroke="#334155"
          strokeWidth={2}
        />
      );
  }
}
