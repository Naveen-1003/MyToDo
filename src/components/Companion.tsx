import React, { useCallback, useRef, useState } from 'react';
import { GestureResponderEvent, LayoutChangeEvent, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { GirlScene, KuzuScene, MascotScene, ResponsiveMascotScene } from '@/rive/scenes';
import { Txt } from './Txt';
import { getItem } from '@/logic/shop';
import { Character, useApp } from '@/store/useApp';
import { alpha, colors } from '@/theme';
import * as fx from '@/lib/haptics';

const CENTER = { x: 0.5, y: 0.5 };

/** Width / height of each character's artboard, so the touch area hugs the artwork. */
const ASPECT: Record<Character, number> = { blinky: 1, kuzu: 500 / 749, girl: 16 / 9, mascot: 1, merv: 1 };

/**
 * Each .riv ships with a flat, baked-in backdrop that cannot be recoloured. The stage is painted the same
 * colour so the artboard edges disappear, then vignette + scrim layers dissolve that colour into the card.
 */
const BACKDROP: Record<Character, string> = { girl: '#8D8DFF', blinky: '#FFFFFF', kuzu: '#AAAAAA', mascot: '#FFFFFF', merv: '#FFFFFF' };
/** Extra darkening so bright baked backdrops (Blinky's white) don't glare against the dark UI. */
const DIM: Record<Character, number> = { girl: 0, blinky: 0.08, kuzu: 0.1, mascot: 0, merv: 0 };
/**
 * Kuzu's artboard is a tall poster with a small sheep; zoom in on the sheep (and push the poster title out
 * of view) so it fills the stage like the other characters. `focus` is the sheep's height on the artboard.
 */
const ZOOM: Record<Character, { zoom: number; focus: number }> = {
  girl: { zoom: 1, focus: 0.5 }, blinky: { zoom: 1, focus: 0.5 }, mascot: { zoom: 1, focus: 0.5 }, merv: { zoom: 1, focus: 0.5 }, kuzu: { zoom: 1.55, focus: 0.58 },
};
const NAME: Record<Character, string> = { girl: 'Girl', blinky: 'Blinky', kuzu: 'Kuzu', mascot: 'Orson', merv: 'Merv' };

/** Lighting over the baked backdrop: spotlight vignette at the edges, fade into the card at the bottom. */
function StageLight({ id, dim }: { id: string; dim: number }) {
  return (
    <Svg style={StyleSheet.absoluteFill} pointerEvents="none" preserveAspectRatio="none">
      <Defs>
        <RadialGradient id={`${id}v`} cx="50%" cy="46%" rx="75%" ry="80%">
          <Stop offset="0.45" stopColor={colors.bg} stopOpacity="0" />
          <Stop offset="1" stopColor={colors.bg} stopOpacity="0.62" />
        </RadialGradient>
        <LinearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0.6" stopColor={colors.card} stopOpacity="0" />
          <Stop offset="0.92" stopColor={colors.card} stopOpacity="0.96" />
          <Stop offset="1" stopColor={colors.card} stopOpacity="1" />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={colors.bg} fillOpacity={dim} />
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id}v)`} />
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id}s)`} />
    </Svg>
  );
}

/**
 * The companion, shown as a lit stage that bleeds into the card it sits on (place it at the top of a
 * zero-padding card). `caption` is rendered as the character's speech bubble.
 * - Girl: her gaze follows your finger while you touch her.
 * - Kuzu: tap the left/right half to wiggle that ear.
 * - Blinky: recoloured from the equipped shop item.
 * - Orson and Merv (Responsive Mascots): wave, cheers and eats cookies on his own and when tapped.
 */
export function Companion({ height = 230, caption, id = 'stage', preload = false }: {
  height?: number; caption?: string; id?: string; /** Keep every character loaded so switching is instant. */ preload?: boolean;
}) {
  const character = useApp((s) => s.character);
  const equipped = useApp((s) => s.equipped);
  const [availableW, setAvailableW] = useState(0);
  const [gaze, setGaze] = useState(CENTER);
  const [pressed, setPressed] = useState(false);
  const [ear, setEar] = useState<{ side: 'l' | 'r'; n: number }>({ side: 'l', n: 0 });
  const [poke, setPoke] = useState(0);
  const lastMove = useRef(0);
  // Characters stay mounted once loaded, so switching never shows a loading placeholder again.
  const [loaded, setLoaded] = useState<Set<Character>>(() => new Set([character]));
  if (!loaded.has(character)) setLoaded(new Set(loaded).add(character));
  const has = (c: Character) => preload || loaded.has(c);
  const blank = <View />; // no emoji placeholder while the animation file loads
  const geo = (c: Character) => {
    const z = ZOOM[c];
    const w = Math.max(0, Math.min(availableW, height * ASPECT[c])) * z.zoom;
    const h = w / ASPECT[c];
    return { w, h, top: z.zoom === 1 ? (height - h) / 2 : height * 0.42 - h * z.focus };
  };
  const place = (c: Character) => {
    const g = geo(c);
    return { position: 'absolute' as const, top: g.top - top, left: (fw - g.w) / 2, width: g.w, height: g.h, opacity: character === c ? 1 : 0 };
  };

  const aspect = ASPECT[character];
  const { zoom, focus } = ZOOM[character];
  const baseW = Math.max(0, Math.min(availableW, height * aspect));
  const fw = baseW * zoom;
  const fh = fw / aspect;
  // Vertical position of the artboard in the stage: centred, except zoomed art is aimed at its focus point.
  const top = zoom === 1 ? (height - fh) / 2 : height * 0.42 - fh * focus;
  const accent = character === 'blinky' ? getItem(equipped).color : character === 'kuzu' ? colors.gold : character === 'mascot' ? colors.cyan : character === 'merv' ? colors.gold : colors.violet;

  const onLayout = (e: LayoutChangeEvent) => setAvailableW(e.nativeEvent.layout.width);

  const move = useCallback((e: GestureResponderEvent) => {
    const now = Date.now();
    if (now - lastMove.current < 40 || fw === 0) return; // ~25 updates/s is plenty for a gaze
    lastMove.current = now;
    const { locationX, locationY } = e.nativeEvent;
    setGaze({ x: Math.max(0, Math.min(1, locationX / fw)), y: Math.max(0, Math.min(1, locationY / fh)) });
  }, [fw, fh]);

  const start = useCallback((e: GestureResponderEvent) => {
    move(e);
    setPressed(true);
    if (character === 'mascot' || character === 'merv') { fx.tap(); setPoke((n) => n + 1); }
    if (character === 'kuzu' && fw > 0) {
      fx.tap();
      setEar((prev) => ({ side: e.nativeEvent.locationX < fw / 2 ? 'l' : 'r', n: prev.n + 1 }));
    }
  }, [move, character, fw]);

  const release = useCallback(() => { setGaze(CENTER); setPressed(false); }, []);

  return (
    <View style={[styles.stage, { height, backgroundColor: BACKDROP[character] }]} onLayout={onLayout}>
      {fw > 0 && (
        <View
          style={{ position: 'absolute', top, width: fw, height: fh }}
          onTouchStart={start} onTouchMove={move} onTouchEnd={release} onTouchCancel={release}
        >
          {has('girl') && (
            <View style={place('girl')} pointerEvents="none">
              <GirlScene width={geo('girl').w} height={geo('girl').h} gaze={gaze} paused={character !== 'girl'} fallback={blank} />
            </View>
          )}
          {has('kuzu') && (
            <View style={place('kuzu')} pointerEvents="none">
              <KuzuScene width={geo('kuzu').w} height={geo('kuzu').h} pressed={pressed} ear={ear} paused={character !== 'kuzu'} fallback={blank} />
            </View>
          )}
          {has('mascot') && (
            <View style={place('mascot')} pointerEvents="none">
              <ResponsiveMascotScene who="Orson" size={geo('mascot').w} poke={poke} paused={character !== 'mascot'} fallback={blank} />
            </View>
          )}
          {has('merv') && (
            <View style={place('merv')} pointerEvents="none">
              <ResponsiveMascotScene who="Merv" size={geo('merv').w} poke={poke} paused={character !== 'merv'} fallback={blank} />
            </View>
          )}
          {has('blinky') && (
            <View style={place('blinky')} pointerEvents="none">
              <MascotScene color={getItem(equipped).color} size={geo('blinky').w} paused={character !== 'blinky'} fallback={blank} />
            </View>
          )}
        </View>
      )}
      <StageLight id={`${id}-${character}`} dim={DIM[character]} />
      <View style={[styles.tag, { borderColor: alpha(accent, 0.8), backgroundColor: alpha(colors.bg, 0.72) }]} pointerEvents="none">
        <View style={[styles.dot, { backgroundColor: accent, shadowColor: accent }]} />
        <Txt variant="label" color={colors.text} style={{ fontSize: 11 }}>{NAME[character]}</Txt>
      </View>
      {caption ? (
        <View style={styles.bubble} pointerEvents="none">
          <Txt variant="caption" color={colors.text} style={{ textAlign: 'center' }}>“{caption}”</Txt>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { width: '100%', alignItems: 'center', overflow: 'hidden' },
  tag: {
    position: 'absolute', top: 12, left: 12, flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1,
  },
  dot: { width: 8, height: 8, borderRadius: 4, shadowOpacity: 1, shadowRadius: 5, shadowOffset: { width: 0, height: 0 } },
  bubble: {
    position: 'absolute', bottom: 10, alignSelf: 'center', maxWidth: '88%',
    paddingHorizontal: 14, paddingVertical: 5, borderRadius: 999, backgroundColor: alpha('#FFFFFF', 0.08),
    borderWidth: 1, borderColor: alpha('#FFFFFF', 0.1),
  },
});
