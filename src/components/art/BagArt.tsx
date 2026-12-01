import React from 'react';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient,
  RadialGradient,
  Stop,
  Path,
  Pattern,
  Polygon,
  Rect,
  Text as SvgText,
} from 'react-native-svg';
import { mixBagColor, normalizeBagColor } from "../../domain/customization";
import type { BagDecoration } from '../../domain/customization';
import { BagSpec, CosmeticBagTheme } from '../../domain/types';

interface BagLayerProps {
  spec: BagSpec;
  gridWidthPx: number;
  gridHeightPx: number;
  theme?: CosmeticBagTheme;
  isLifting?: boolean;
  totalWeight?: number;
  storeName?: string;
  decoration?: BagDecoration;
}

function getPalette(spec: BagSpec, theme: CosmeticBagTheme, color?: string) {
  if (spec.bagType === 'insulated') {
    return {
      outer: '#2c6b74',
      outerDark: '#1d4d54',
      outerLight: '#3d8691',
      inner: '#d5e4e8',
      innerShade: '#b8ced4',
      gusset: '#235961',
      handle: '#1b3a40',
      stitch: '#8ecae6',
      labelBg: '#f0f9ff',
      labelText: '#164e63',
    };
  }
  const custom = color ? normalizeBagColor(color) : null;
  if (custom) {
    return {
      outer: custom, outerDark: mixBagColor(custom, 0, 0.28), outerLight: mixBagColor(custom, 255, 0.30),
      inner: mixBagColor(custom, 255, 0.14), innerShade: mixBagColor(custom, 0, 0.14),
      gusset: mixBagColor(custom, 0, 0.2), handle: mixBagColor(custom, 0, 0.36),
      stitch: mixBagColor(custom, 255, 0.68), labelBg: '#fff6e7', labelText: '#362c26',
    };
  }
  if (color === 'ocean' || color === 'rose') {
    const blue = color === 'ocean';
    return {
      outer: blue ? '#547f92' : '#ad7482',
      outerDark: blue ? '#294b58' : '#744252',
      outerLight: blue ? '#8bb0bb' : '#d6a4ac',
      inner: blue ? '#537f8d' : '#ad7482',
      innerShade: blue ? '#385f6e' : '#8d5364',
      gusset: blue ? '#456c79' : '#915d69',
      handle: blue ? '#214d58' : '#713e4e',
      stitch: blue ? '#d4eef2' : '#f7d7da',
      labelBg: '#fff6e7',
      labelText: '#362c26',
    };
  }
  if (theme === 'bakery_stripe') {
    return {
      outer: '#c79e6c',
      outerDark: '#a77e4e',
      outerLight: '#d8b382',
      inner: '#b48a58',
      innerShade: '#987143',
      gusset: '#ab8253',
      handle: '#7a5230',
      stitch: '#9b2c2c',
      labelBg: '#fffaf0',
      labelText: '#9b2c2c',
    };
  }
  if (theme === 'market_olive') {
    return {
      outer: '#b79b73',
      outerDark: '#997d56',
      outerLight: '#cbb18a',
      inner: '#a38760',
      innerShade: '#886e4b',
      gusset: '#9d825b',
      handle: '#4a5d3f',
      stitch: '#4a5d3f',
      labelBg: '#f7faf0',
      labelText: '#354f2b',
    };
  }
  return {
    outer: '#c49a67',
    outerDark: '#a47949',
    outerLight: '#d5ae7c',
    inner: '#b08654',
    innerShade: '#946c3f',
    gusset: '#a97f4e',
    handle: '#7c552d',
    stitch: '#6b4723',
    labelBg: '#faf3e6',
    labelText: '#4a3219',
  };
}

export const BagBackLayer = React.memo(function BagBackLayer({
  spec,
  gridWidthPx,
  gridHeightPx,
  theme = 'classic_kraft',
  isLifting = false,
  decoration,
}: BagLayerProps) {
  const pal = getPalette(spec, theme, decoration?.customColor ?? decoration?.color);
  const padX = 24;
  const padTop = 34;
  const padBottom = 18;
  const totalW = gridWidthPx + padX * 2;
  const totalH = gridHeightPx + padTop + padBottom;

  return (
    <Svg width={totalW} height={totalH} viewBox={`0 0 ${totalW} ${totalH}`}>
      <Defs>
        <LinearGradient id="bagInterior" x1="0%" y1="0%" x2="15%" y2="100%">
          <Stop offset="0%" stopColor={pal.innerShade} />
          <Stop offset="42%" stopColor={pal.inner} />
          <Stop offset="100%" stopColor={pal.outerLight} />
        </LinearGradient>
        <RadialGradient id="bagContactShadow" cx="50%" cy="50%" rx="50%" ry="50%">
          <Stop offset="0%" stopColor="#19140e" stopOpacity={0.66} />
          <Stop offset="100%" stopColor="#19140e" stopOpacity={0} />
        </RadialGradient>
        <Pattern id={`kraftFiber_${spec.id}`} width="32" height="32" patternUnits="userSpaceOnUse">
          <Path
            d="M3 7 L11 9 M19 4 L25 5 M7 20 L16 18 M22 25 L29 27"
            stroke="#5a3b1a"
            strokeWidth={0.7}
            opacity={0.14}
          />
          <Circle cx={14} cy={12} r={0.6} fill="#4a2e12" opacity={0.16} />
          <Circle cx={26} cy={17} r={0.5} fill="#4a2e12" opacity={0.14} />
        </Pattern>
      </Defs>

      <Ellipse
        cx={totalW / 2}
        cy={totalH - 12}
        rx={gridWidthPx * 0.56}
        ry={isLifting ? 8 : 13}
        fill="url(#bagContactShadow)"
        opacity={isLifting ? 0.24 : 0.64}
      />

      <Path
        d={`M ${totalW * 0.36} ${padTop - 2} C ${totalW * 0.36} ${isLifting ? -28 : 4}, ${totalW * 0.64} ${isLifting ? -28 : 4}, ${totalW * 0.64} ${padTop - 2}`}
        fill="none"
        stroke={pal.handle}
        strokeWidth={6.5}
        strokeLinecap="round"
      />

      <Polygon
        points={`${padX - 10},${padTop - 16} ${totalW - padX + 10},${padTop - 16} ${totalW - padX + 4},${padTop} ${padX - 4},${padTop}`}
        fill={pal.outerDark}
        stroke="#4f361b"
        strokeWidth={1.8}
        strokeLinejoin="round"
      />

      <Rect
        x={padX - 4}
        y={padTop}
        width={gridWidthPx + 8}
        height={gridHeightPx + 4}
        rx={3}
        fill="url(#bagInterior)"
        stroke="#4f361b"
        strokeWidth={1.8}
      />
      <Rect
        x={padX - 4}
        y={padTop}
        width={gridWidthPx + 8}
        height={gridHeightPx + 4}
        rx={3}
        fill={`url(#kraftFiber_${spec.id})`}
      />

      {spec.bagType === 'insulated' && (
        <G opacity={0.3}>
          {Array.from({ length: Math.ceil(gridWidthPx / 28) }).map((_, i) => (
            <Line
              key={`v_${i}`}
              x1={padX + i * 28}
              y1={padTop}
              x2={padX + i * 28}
              y2={padTop + gridHeightPx}
              stroke="#ffffff"
              strokeWidth={1}
              strokeDasharray="4 4"
            />
          ))}
        </G>
      )}

      <Polygon
        points={`${padX - 10},${padTop - 16} ${padX - 4},${padTop} ${padX - 4},${padTop + gridHeightPx + 4} ${padX - 14},${padTop + gridHeightPx - 4}`}
        fill={pal.gusset}
        stroke="#4f361b"
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <Polygon
        points={`${totalW - padX + 10},${padTop - 16} ${totalW - padX + 4},${padTop} ${totalW - padX + 4},${padTop + gridHeightPx + 4} ${totalW - padX + 14},${padTop + gridHeightPx - 4}`}
        fill={pal.gusset}
        stroke="#4f361b"
        strokeWidth={1.6}
        strokeLinejoin="round"
      />

      <Line
        x1={padX - 9}
        y1={padTop - 8}
        x2={padX - 9}
        y2={padTop + gridHeightPx - 2}
        stroke="#4f361b"
        strokeWidth={1}
        opacity={0.4}
      />
      <Line
        x1={totalW - padX + 9}
        y1={padTop - 8}
        x2={totalW - padX + 9}
        y2={padTop + gridHeightPx - 2}
        stroke="#4f361b"
        strokeWidth={1}
        opacity={0.4}
      />

      <Polygon
        points={`${padX - 4},${padTop + gridHeightPx} ${totalW - padX + 4},${padTop + gridHeightPx} ${totalW - padX + 10},${padTop + gridHeightPx + 8} ${padX - 10},${padTop + gridHeightPx + 8}`}
        fill={pal.innerShade}
        stroke="#4f361b"
        strokeWidth={1.4}
      />
    </Svg>
  );
});

export const BagFrontLayer = React.memo(function BagFrontLayer({
  spec,
  gridWidthPx,
  gridHeightPx,
  theme = 'classic_kraft',
  isLifting = false,
  totalWeight = 0,
  storeName = '',
  decoration,
}: BagLayerProps) {
  const pal = getPalette(spec, theme, decoration?.customColor ?? decoration?.color);
  const padX = 24;
  const padTop = 34;
  const padBottom = 18;
  const totalW = gridWidthPx + padX * 2;
  const totalH = gridHeightPx + padTop + padBottom;
  const bottomY = padTop + gridHeightPx + 6;
  const ornament = decoration?.sticker === 'apple' ? '🍎'
    : decoration?.sticker === 'star' ? '⭐' : decoration?.sticker === 'heart' ? '💚' : '';
  const customNote = decoration?.text ?? '';
  const noteY = Math.max(14, padTop - 15);
  const printName = storeName || (spec.bagType === 'insulated' ? 'INSULATED' : `${spec.width}x${spec.height} · ${spec.maxWeight} LB`);
  const sag = Math.min(4, Math.floor(totalWeight / 5));

  return (
    <Svg width={totalW} height={totalH} viewBox={`0 0 ${totalW} ${totalH}`}>
      <Defs>
        <Pattern id="bagTrim" patternUnits="userSpaceOnUse" width={12} height={12}>
          {decoration?.pattern === 'dots'
            ? <Circle cx={5} cy={5} r={2.5} fill={pal.labelBg} opacity={0.72} />
            : <Path d="M-3 3 L3 -3 M0 12 L12 0 M9 15 L15 9"
                stroke={pal.labelBg} strokeWidth={3} opacity={0.6} />}
        </Pattern>
      </Defs>
      {decoration?.pattern && !isLifting && (
        <Rect x={padX - 9} y={padTop - 15} width={gridWidthPx + 18} height={12}
          rx={2} fill="url(#bagTrim)" />
      )}
      {isLifting ? (
        <G>
          <Path
            d={`M ${padX - 6} ${padTop + 2} Q ${totalW / 2} ${padTop + 6 + sag} ${totalW - padX + 6} ${padTop + 2} L ${totalW - padX + 10} ${bottomY} Q ${totalW / 2} ${bottomY + 3} ${padX - 10} ${bottomY} Z`}
            fill={pal.outer}
            stroke="#4f361b"
            strokeWidth={2}
            strokeLinejoin="round"
          />
          {theme === 'bakery_stripe' && spec.bagType === 'paper' && (
            <G opacity={0.24}>
              <Rect x={padX + 18} y={padTop + 12} width={16} height={gridHeightPx - 14} fill="#9b2c2c" />
              <Rect x={totalW - padX - 34} y={padTop + 12} width={16} height={gridHeightPx - 14} fill="#9b2c2c" />
            </G>
          )}
          <Line
            x1={padX + 2}
            y1={padTop + 14}
            x2={padX - 1}
            y2={bottomY - 8}
            stroke={pal.stitch}
            strokeWidth={1.4}
            strokeDasharray="4 4"
            opacity={0.7}
          />
          <Line
            x1={totalW - padX - 2}
            y1={padTop + 14}
            x2={totalW - padX + 1}
            y2={bottomY - 8}
            stroke={pal.stitch}
            strokeWidth={1.4}
            strokeDasharray="4 4"
            opacity={0.7}
          />
          <Rect
            x={totalW / 2 - 48}
            y={padTop + gridHeightPx * 0.42}
            width={96}
            height={34}
            rx={4}
            fill={pal.labelBg}
            stroke="#4f361b"
            strokeWidth={1.4}
          />
          <SvgText
            x={totalW / 2}
            y={padTop + gridHeightPx * 0.42 + 21}
            textAnchor="middle"
            fontSize={10}
            fontWeight="800"
            fill={pal.labelText}
          >
            {storeName || (spec.bagType === 'insulated' ? 'CHILL LOCK' : 'FRESH MARKET')}
          </SvgText>
          <Path
            d={`M ${totalW * 0.34} ${padTop + 12} C ${totalW * 0.35} -22, ${totalW * 0.65} -22, ${totalW * 0.66} ${padTop + 12}`}
            fill="none"
            stroke={pal.handle}
            strokeWidth={7}
            strokeLinecap="round"
          />
          <Rect x={totalW * 0.31} y={padTop + 6} width={18} height={12} rx={2} fill={pal.outerDark} stroke="#4f361b" strokeWidth={1} />
          <Rect x={totalW * 0.69 - 18} y={padTop + 6} width={18} height={12} rx={2} fill={pal.outerDark} stroke="#4f361b" strokeWidth={1} />
        </G>
      ) : (
        <G>
          <Path
            d={`M ${padX - 10} ${bottomY - 12} Q ${totalW / 2} ${bottomY - 8} ${totalW - padX + 10} ${bottomY - 12} L ${totalW - padX + 12} ${bottomY + 6} Q ${totalW / 2} ${bottomY + 10} ${padX - 12} ${bottomY + 6} Z`}
            fill={pal.outerLight}
            stroke="#4f361b"
            strokeWidth={1.8}
            strokeLinejoin="round"
          />
          <Path
            d={`M ${padX - 11} ${bottomY + 2} L ${totalW - padX + 11} ${bottomY + 2}`}
            stroke={pal.stitch}
            strokeWidth={1.3}
            strokeDasharray="4 4"
            opacity={0.7}
          />
          <Path
            d={`M ${totalW * 0.36} ${bottomY + 4} C ${totalW * 0.38} ${bottomY + 20}, ${totalW * 0.62} ${bottomY + 20}, ${totalW * 0.64} ${bottomY + 4}`}
            fill="none"
            stroke={pal.handle}
            strokeWidth={5.5}
            strokeLinecap="round"
            opacity={0.85}
          />
          <Rect
            x={totalW / 2 - (storeName ? 56 : 42)}
            y={bottomY - 10}
            width={storeName ? 112 : 84}
            height={14}
            rx={3}
            fill={pal.labelBg}
            stroke="#4f361b"
            strokeWidth={1.1}
          />
          <SvgText
            x={totalW / 2}
            y={bottomY}
            textAnchor="middle"
            fontSize={7.5}
            fontWeight="800"
            fill={pal.labelText}
          >
            {printName}
          </SvgText>
        </G>
      )}
      {(ornament || customNote) && !isLifting && (
        <G>
          <Rect x={totalW / 2 - 60} y={noteY - 12} width={120} height={15} rx={4}
            fill={pal.labelBg} stroke={pal.outerDark} strokeWidth={1} />
          <SvgText x={totalW / 2} y={noteY - 1} textAnchor="middle"
            fontSize={customNote.length > 14 ? 7 : 8} fontWeight="800" fill={pal.labelText}>
            {[ornament, customNote].filter(Boolean).join(' ')}
          </SvgText>
        </G>
      )}
    </Svg>
  );
});

export const ClosedBagPreview = React.memo(function ClosedBagPreview({
  spec, theme = 'classic_kraft', decoration, storeName = '',
}: Pick<BagLayerProps, 'spec' | 'theme' | 'decoration' | 'storeName'>) {
  const palette = getPalette(spec, theme, decoration?.customColor ?? decoration?.color);
  const icon = decoration?.sticker === 'apple' ? '🍎' : decoration?.sticker === 'star' ? '⭐' : decoration?.sticker === 'heart' ? '💚' : '';
  return (
    <Svg width={198} height={151} viewBox="0 0 198 151">
      <Defs>
        <LinearGradient id="closedPaper" x1="0%" y1="5%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor={palette.outerLight} />
          <Stop offset="100%" stopColor={palette.outer} />
        </LinearGradient>
        <Pattern id="closedPattern" width={12} height={12} patternUnits="userSpaceOnUse">
          {decoration?.pattern === 'dots' ? <Circle cx={5} cy={5} r={2} fill={palette.stitch} />
            : <Path d="M-3 3L3-3 M0 12L12 0 M9 15L15 9" stroke={palette.stitch} strokeWidth={2.5} />}
        </Pattern>
      </Defs>
      <Ellipse cx={100} cy={139} rx={68} ry={7} fill="#352617" opacity={0.18} />
      <Path d="M72 43 C72 7 121 7 122 43" fill="none" stroke={palette.handle} strokeWidth={6} />
      <Path d="M40 39 L158 39 L172 125 L156 138 L44 138 L29 126 Z"
        fill={palette.gusset} stroke={palette.outerDark} strokeWidth={2} />
      <Path d="M40 41 L156 41 L153 135 L45 135 Z"
        fill="url(#closedPaper)" stroke={palette.outerDark} strokeWidth={2} />
      <Path d="M42 48 L154 48 M46 128 L152 128" stroke={palette.stitch} strokeWidth={1.5} strokeDasharray="4 3" />
      {decoration?.pattern && <Path d="M41 52H155L154 67H42Z" fill="url(#closedPattern)" />}
      <Rect x={49} y={77} width={100} height={25} rx={5} fill={palette.labelBg} stroke={palette.outerDark} />
      <SvgText x={99} y={93} textAnchor="middle" fontWeight="800" fontSize={storeName.length > 13 ? 8 : 10}
        fill={palette.labelText}>{storeName || 'Fresh Market'}</SvgText>
      <SvgText x={99} y={118} textAnchor="middle" fontSize={9} fill={palette.labelText}>
        {[icon, decoration?.text].filter(Boolean).join(' ')}
      </SvgText>
    </Svg>
  );
});
