/* eslint-disable @typescript-eslint/no-require-imports -- Metro bundles static assets via require() */
/** Rive files bundled with the app (see CREDITS in the Hero screen). */
export const RIVE = {
  mascot: require('../../assets/rive/29117-55196-fully-customizable-mascot-rig-and-dynamic-accessory-system.riv'),
  streak: require('../../assets/rive/27337-51650-dynamic-streak-fire.riv'),
  levelUp: require('../../assets/rive/22243-41657-level-up.riv'),
  aquarium: require('../../assets/rive/28158-53168-interactive-aquarium.riv'),
  girl: require('../../assets/rive/19397-36522-girl-animation-cursor-tracking.riv'),
  kuzu: require('../../assets/rive/28304-53466-kuzu-kuzu-mee.riv'),
  responsive: require('../../assets/rive/24673-46114-responsive-mascots.riv'),
  follow: require('../../assets/rive/28334-53514-interactive-character-follow.riv'),
} as const satisfies Record<string, number>;

export type RiveKey = keyof typeof RIVE;

export type RiveCredit = { title: string; author: string; url: string };

/** Marketplace files are CC BY: creators are credited in-app. */
export const RIVE_CREDITS: RiveCredit[] = [
  { title: 'Customizable Mascot Rig', author: 'VinCrea', url: 'https://rive.app/marketplace/29117-55196-fully-customizable-mascot-rig-and-dynamic-accessory-system/' },
  { title: 'Dynamic Streak Fire', author: 'aristote', url: 'https://rive.app/marketplace/27337-51650-dynamic-streak-fire/' },
  { title: 'Level up!', author: 'Maximized', url: 'https://www.rive.app/marketplace/22243-41657-level-up/' },
  { title: 'Interactive Aquarium', author: 'Rive community', url: 'https://rive.app/marketplace/28158-53168-interactive-aquarium/' },
  { title: 'Girl Animation (cursor tracking)', author: 'Rive community', url: 'https://rive.app/marketplace/19397-36522-girl-animation-cursor-tracking/' },
  { title: 'Kuzu Kuzu Mee', author: 'Rive community', url: 'https://rive.app/marketplace/28304-53466-kuzu-kuzu-mee/' },
  { title: 'Responsive Mascots', author: 'Rive community', url: 'https://rive.app/marketplace/24673-46114-responsive-mascots/' },
  { title: 'Interactive Character Follow', author: 'Rive community', url: 'https://rive.app/marketplace/28334-53514-interactive-character-follow/' },
];
