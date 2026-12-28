import React, { useEffect, useState } from 'react';
import { Animated, Easing } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { native } from './Kit';

type Range = readonly (number | string)[];
interface Path { at?: number[]; x?: Range; y?: Range; scale?: Range; scaleX?: Range; scaleY?: Range; rotate?: Range; opacity?: Range }

/** Plays one movement when it appears, or repeats it. When still, it goes straight to the end. */
export function Moving({ path, ms, delay = 0, loop, still, easing = Easing.linear, origin, style, children }: {
  path: Path; ms: number; delay?: number; loop?: boolean; still: boolean; easing?: (value: number) => number;
  origin?: string; style?: StyleProp<ViewStyle>; children?: React.ReactNode;
}) {
  const [time] = useState(() => new Animated.Value(still ? 1 : 0));
  useEffect(() => {
    if (still) { time.setValue(1); return; }
    const once = Animated.timing(time, { toValue: 1, duration: ms, delay, easing, useNativeDriver: native });
    const animation = loop ? Animated.loop(once) : once;
    animation.start();
    return () => animation.stop();
    // The movement is fixed when the view appears; give the view a new key to play another.
  }, [still, time]);
  const follow = (values: Range) => time.interpolate({
    inputRange: path.at ?? values.map((_, i) => i / (values.length - 1)), outputRange: values as number[] });
  const transform = [
    ...(path.x ? [{ translateX: follow(path.x) }] : []), ...(path.y ? [{ translateY: follow(path.y) }] : []),
    ...(path.rotate ? [{ rotate: follow(path.rotate) }] : []), ...(path.scale ? [{ scale: follow(path.scale) }] : []),
    ...(path.scaleX ? [{ scaleX: follow(path.scaleX) }] : []), ...(path.scaleY ? [{ scaleY: follow(path.scaleY) }] : []),
  ] as unknown as ViewStyle['transform'];
  return <Animated.View pointerEvents="none" style={[style, { transform, transformOrigin: origin }, path.opacity && { opacity: follow(path.opacity) }]}>{children}</Animated.View>;
}
