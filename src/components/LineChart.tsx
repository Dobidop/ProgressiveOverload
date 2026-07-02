import { useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { colors } from '../theme';

export interface ChartPoint {
  value: number;
  label?: string;
}

const HEIGHT = 200;
const PAD = { left: 48, right: 14, top: 14, bottom: 26 };

export function LineChart({
  points,
  color = colors.accent,
  formatY = (n) => String(Math.round(n)),
}: {
  points: ChartPoint[];
  color?: string;
  formatY?: (n: number) => string;
}) {
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  if (points.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyText}>No data yet — log a few sessions.</Text>
      </View>
    );
  }

  const plotW = Math.max(0, width - PAD.left - PAD.right);
  const plotH = HEIGHT - PAD.top - PAD.bottom;

  const values = points.map((p) => p.value);
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (min === max) {
    // Flat series — pad so the line sits mid-plot instead of on an edge.
    min = min === 0 ? 0 : min * 0.95;
    max = max === 0 ? 1 : max * 1.05;
  }

  const x = (i: number) => PAD.left + (points.length === 1 ? plotW / 2 : (i / (points.length - 1)) * plotW);
  const y = (v: number) => PAD.top + (1 - (v - min) / (max - min)) * plotH;

  const polyline = points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ');
  const midY = (min + max) / 2;

  return (
    <View onLayout={onLayout}>
      {width > 0 && (
        <Svg width={width} height={HEIGHT}>
          {/* horizontal gridlines + y labels at min / mid / max */}
          {[max, midY, min].map((v, idx) => (
            <Line
              key={`grid-${idx}`}
              x1={PAD.left}
              x2={width - PAD.right}
              y1={y(v)}
              y2={y(v)}
              stroke={colors.border}
              strokeWidth={1}
            />
          ))}
          {[max, midY, min].map((v, idx) => (
            <SvgText
              key={`ylab-${idx}`}
              x={PAD.left - 6}
              y={y(v) + 4}
              fontSize={10}
              fill={colors.textMuted}
              textAnchor="end"
            >
              {formatY(v)}
            </SvgText>
          ))}

          <Polyline points={polyline} fill="none" stroke={color} strokeWidth={2} />
          {points.map((p, i) => (
            <Circle key={`pt-${i}`} cx={x(i)} cy={y(p.value)} r={3} fill={color} />
          ))}

          {/* x labels: first and last */}
          {points[0]?.label && (
            <SvgText x={PAD.left} y={HEIGHT - 8} fontSize={10} fill={colors.textMuted} textAnchor="start">
              {points[0].label}
            </SvgText>
          )}
          {points.length > 1 && points[points.length - 1]?.label && (
            <SvgText
              x={width - PAD.right}
              y={HEIGHT - 8}
              fontSize={10}
              fill={colors.textMuted}
              textAnchor="end"
            >
              {points[points.length - 1].label}
            </SvgText>
          )}
        </Svg>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { height: HEIGHT, alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: colors.textMuted, fontSize: 13 },
});
