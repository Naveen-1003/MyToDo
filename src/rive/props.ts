import { RiveColor, type ViewModelInstance } from '@rive-app/react-native';

/**
 * Data-binding writes never throw into React: a missing property just logs once
 * (animation files are third-party and may differ from what we expect).
 */
const warned = new Set<string>();
function guard(path: string, fn: () => void) {
  try {
    fn();
  } catch (e) {
    if (!warned.has(path)) {
      warned.add(path);
      console.warn(`[rive] could not set "${path}":`, e);
    }
  }
}

export function setNumber(vm: ViewModelInstance | null | undefined, path: string, value: number) {
  if (!vm || !Number.isFinite(value)) return;
  guard(path, () => vm.numberProperty(path)?.set(value));
}

export function setBool(vm: ViewModelInstance | null | undefined, path: string, value: boolean) {
  if (!vm) return;
  guard(path, () => vm.booleanProperty(path)?.set(value));
}

export function setColor(vm: ViewModelInstance | null | undefined, path: string, hex: string) {
  if (!vm) return;
  guard(path, () => vm.colorProperty(path)?.set(RiveColor.fromHexString(hex).toInt()));
}

export function fire(vm: ViewModelInstance | null | undefined, path: string) {
  if (!vm) return;
  guard(path, () => vm.triggerProperty(path)?.trigger());
}

export function setEnum(vm: ViewModelInstance | null | undefined, path: string, value: string) {
  if (!vm) return;
  guard(path, () => vm.enumProperty(path)?.set(value));
}
