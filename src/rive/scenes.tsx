import React, { Component, ReactNode, useEffect, useRef, useState } from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import {
  DataBindMode, Fit, RiveView, useRiveFile, useViewModelInstance, type RiveFile, type ViewModelInstance,
} from '@rive-app/react-native';
import { useIsFocused } from 'expo-router';
import { companionPalette } from '@/logic/colors';
import { fire, setBool, setColor, setEnum, setNumber } from './props';
import { RIVE } from './assets';

/* ─────────────────────────── plumbing ─────────────────────────── */

type Scene = {
  file: RiveFile | null | undefined;
  instance: ViewModelInstance | null | undefined;
  /** File loaded and its view-model instance resolved (or confirmed absent). */
  ready: boolean;
  failed: boolean;
};

/** Loads a bundled .riv and the view-model instance bound to `artboardName`. */
function useScene(source: number, artboardName: string): Scene {
  const { riveFile, error } = useRiveFile(source);
  const vm = useViewModelInstance(riveFile ?? undefined, { async: true, artboardName });
  const instance = vm.instance;
  return {
    file: riveFile,
    instance,
    // A missing view model is fine (some files have none); only a failed file load is fatal.
    ready: !!riveFile && !vm.isLoading,
    failed: !!error,
  };
}

/** Catches render-time crashes from a third-party animation so one bad file never blanks a screen. */
class RiveGuard extends Component<{ fallback: ReactNode; children: ReactNode }, { crashed: boolean }> {
  state = { crashed: false };
  static getDerivedStateFromError() { return { crashed: true }; }
  componentDidCatch(error: unknown) { console.warn('[rive] scene crashed, showing fallback:', error); }
  render() { return this.state.crashed ? this.props.fallback : this.props.children; }
}

type StageProps = {
  scene: Scene;
  artboardName: string;
  style?: StyleProp<ViewStyle>;
  fallback: ReactNode;
  fit?: Fit;
  /** Pause when the screen is hidden or not wanted, to save battery. */
  paused?: boolean;
};

function RiveStage({ scene, artboardName, style, fallback, fit = Fit.Contain, paused }: StageProps) {
  const focused = useIsFocused();
  const [errored, setErrored] = useState(false);
  if (!scene.ready || scene.failed || errored || !scene.file) return <View style={style}>{fallback}</View>;
  return (
    <RiveGuard fallback={<View style={style}>{fallback}</View>}>
      <RiveView
        file={scene.file}
        artboardName={artboardName}
        dataBind={scene.instance ?? DataBindMode.Auto}
        autoPlay
        fit={fit}
        paused={paused || !focused}
        style={style}
        onError={(e) => { console.warn('[rive] view error:', e.message); setErrored(true); }}
      />
    </RiveGuard>
  );
}

const Emoji = ({ glyph, size }: { glyph: string; size: number }) => (
  <View style={styles.center}>
    <Text style={{ fontSize: size * 0.5 }}>{glyph}</Text>
  </View>
);

/* ─────────────────────────── scenes ─────────────────────────── */

/** The mascot companion. Colours come from the equipped shop item. */
export function MascotScene({ color, size, fallback, paused }: { color: string; size: number; fallback?: ReactNode; paused?: boolean }) {
  const scene = useScene(RIVE.mascot, 'Blinky');
  useEffect(() => {
    if (!scene.instance) return;
    const p = companionPalette(color);
    setColor(scene.instance, 'mainColor', p.main);
    setColor(scene.instance, 'lights', p.lights);
    setColor(scene.instance, 'shadowFur', p.shadow);
  }, [scene.instance, color]);
  return (
    <RiveStage scene={scene} artboardName="Blinky" paused={paused} style={{ width: size, height: size }}
      fallback={fallback ?? <Emoji glyph="🐱" size={size} />} />
  );
}

/** Anime-style girl companion whose gaze follows a point (artboard coordinates, 1920x1080). */
export const GIRL_ARTBOARD = { width: 1920, height: 1080 } as const;

export function GirlScene({ width, height, gaze, fallback, paused }: {
  width: number; height: number; gaze: { x: number; y: number }; fallback?: ReactNode; paused?: boolean;
}) {
  const scene = useScene(RIVE.girl, 'Artboard');
  useEffect(() => {
    setNumber(scene.instance, 'Mouse X', gaze.x * GIRL_ARTBOARD.width);
    setNumber(scene.instance, 'Mouse Y', gaze.y * GIRL_ARTBOARD.height);
  }, [scene.instance, gaze.x, gaze.y]);
  return (
    <RiveStage scene={scene} artboardName="Artboard" paused={paused} style={{ width, height }}
      fallback={fallback ?? <Emoji glyph="👧" size={Math.min(width, height)} />} />
  );
}

/** Responsive Mascots: a little creature that waves, cheers and eats a cookie, by itself and when poked. */
const MASCOT_ACTIONS = ['anim_wave', 'anim_happy', 'anim_cookie', 'anim_scared'] as const;
const MASCOT_IDLE = ['anim_wave', 'anim_happy', 'anim_cookie'] as const;
const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

export function ResponsiveMascotScene({ who, size, poke, paused, fallback }: {
  who: 'Orson' | 'Merv'; size: number; /** Changes every time the user taps the mascot. */ poke: number; paused?: boolean; fallback?: ReactNode;
}) {
  const scene = useScene(RIVE.responsive, '00main');
  const instance = scene.instance;
  useEffect(() => { setEnum(instance, 'CharacterSelect', who); }, [instance, who]);
  // Does something every few seconds while visible, so she never just stands there.
  useEffect(() => {
    if (!instance || paused) return;
    let t: ReturnType<typeof setTimeout>;
    const next = () => { t = setTimeout(() => { fire(instance, pick(MASCOT_IDLE)); next(); }, 5000 + Math.random() * 4000); };
    next();
    return () => clearTimeout(t);
  }, [instance, paused]);
  const lastPoke = useRef(poke);
  useEffect(() => {
    if (poke === lastPoke.current) return;
    lastPoke.current = poke;
    fire(instance, pick(MASCOT_ACTIONS));
  }, [instance, poke]);
  return (
    <RiveStage scene={scene} artboardName="00main" paused={paused} style={{ width: size, height: size }}
      fallback={fallback ?? <Emoji glyph="🧸" size={size} />} />
  );
}

/** Kuzu the lamb. Ears wiggle on tap (left/right). */
export function KuzuScene({ width, height, pressed, ear, fallback, paused }: {
  width: number; height: number; pressed: boolean; ear: { side: 'l' | 'r'; n: number };
  fallback?: ReactNode; paused?: boolean;
}) {
  const scene = useScene(RIVE.kuzu, 'sunum');
  const lastEar = useRef(ear.n);
  useEffect(() => { setBool(scene.instance, 'press', pressed); }, [scene.instance, pressed]);
  useEffect(() => {
    if (ear.n !== lastEar.current) {
      lastEar.current = ear.n;
      fire(scene.instance, ear.side === 'l' ? 'lKulak' : 'rKulak');
    }
  }, [scene.instance, ear]);
  return (
    <RiveStage scene={scene} artboardName="sunum" paused={paused} style={{ width, height }}
      fallback={fallback ?? <Emoji glyph="🐑" size={Math.min(width, height)} />} />
  );
}

export function StreakFireScene({ streak, size }: { streak: number; size: number }) {
  const scene = useScene(RIVE.streak, 'streak');
  useEffect(() => { setNumber(scene.instance, 'streak', streak); }, [scene.instance, streak]);
  return (
    <RiveStage scene={scene} artboardName="streak" style={{ width: size, height: size }}
      fallback={<Emoji glyph="🔥" size={size} />} />
  );
}

/** The file's XP row is not bindable (it keeps placeholder text), so callers crop it and show XP themselves. */
export function LevelUpScene({ level, size }: { level: number; size: number }) {
  const scene = useScene(RIVE.levelUp, 'Canvas');
  useEffect(() => {
    setNumber(scene.instance, 'Level', level);
  }, [scene.instance, level]);
  return (
    <RiveStage scene={scene} artboardName="Canvas" style={{ width: size * 0.625, height: size }}
      fallback={<Emoji glyph="🌟" size={size} />} />
  );
}

export function FollowCharacterScene({ size }: { size: number }) {
  const scene = useScene(RIVE.follow, 'Artboard');
  return (
    <RiveStage scene={scene} artboardName="Artboard" style={{ width: size, height: size }}
      fallback={<Emoji glyph="🥷" size={size} />} />
  );
}

/** Fish tank. Fish count follows level; hunger follows how recently you finished a quest. */
export function AquariumScene({ fishCount, hunger, fishColor, feedTick, width, height }: {
  fishCount: number; hunger: number; fishColor: string; feedTick: number; width: number; height: number;
}) {
  const scene = useScene(RIVE.aquarium, 'main');
  const lastFeed = useRef(feedTick);
  const count = Math.max(1, Math.min(5, Math.floor(fishCount)));

  // The 1920x1080 scene is cropped (Fit.Cover) to the tank's shape, so keep the fish swimming in the visible part.
  useEffect(() => {
    const vm = scene.instance;
    if (!vm || width <= 0 || height <= 0) return;
    const visibleW = Math.min(1920, 1080 * (width / height));
    const margin = 90;
    const left = Math.max(100, 960 - visibleW / 2 + margin);
    const right = Math.min(1820, 960 + visibleW / 2 - margin);
    if (right - left > 120) {
      setNumber(vm, 'numArenaLeft', left);
      setNumber(vm, 'numArenaRight', right);
    }
  }, [scene.instance, width, height]);

  useEffect(() => {
    const vm = scene.instance;
    if (!vm) return;
    setNumber(vm, 'numFishMax', count);
    for (let i = 1; i <= 5; i++) {
      setNumber(vm, `propertyOfvmFish${i}/numHunger`, Math.max(0, Math.min(100, hunger)));
    }
    setColor(vm, 'propertyOfvmFish1/colorBase', fishColor);
    setColor(vm, 'propertyOfvmFish1/colorFace', fishColor);
  }, [scene.instance, count, hunger, fishColor]);

  useEffect(() => {
    if (feedTick !== lastFeed.current) {
      lastFeed.current = feedTick;
      fire(scene.instance, 'trigClick');
      for (let i = 1; i <= 5; i++) fire(scene.instance, `propertyOfvmFish${i}/trigEat`);
    }
  }, [scene.instance, feedTick]);

  return (
    <RiveStage scene={scene} artboardName="main" fit={Fit.Cover} style={{ width, height }}
      fallback={<Emoji glyph="🐠" size={Math.min(width, height)} />} />
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
