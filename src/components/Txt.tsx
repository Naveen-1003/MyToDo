import React from 'react';
import { Text, TextProps, TextStyle } from 'react-native';
import { colors, fonts } from '@/theme';

type Variant = 'display' | 'title' | 'body' | 'label' | 'caption';

const VARIANTS: Record<Variant, TextStyle> = {
  display: { fontFamily: fonts.displayBlack, fontSize: 28, letterSpacing: 1 },
  title: { fontFamily: fonts.display, fontSize: 18, letterSpacing: 0.8 },
  body: { fontFamily: fonts.bodySemi, fontSize: 17 },
  label: { fontFamily: fonts.bodyBold, fontSize: 13, letterSpacing: 1.4, textTransform: 'uppercase' },
  caption: { fontFamily: fonts.body, fontSize: 14 },
};

export function Txt({ variant = 'body', color = colors.text, style, ...rest }: TextProps & { variant?: Variant; color?: string }) {
  return <Text {...rest} style={[VARIANTS[variant], { color }, style]} />;
}
