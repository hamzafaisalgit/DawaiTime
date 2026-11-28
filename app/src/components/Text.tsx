import type { ReactNode } from 'react';
import { Text as RNText, StyleSheet, type TextProps as RNTextProps, type TextStyle } from 'react-native';

import { fonts, textVariants, urduText, useColors, type TextVariant } from '@/theme';

interface TextProps extends RNTextProps {
  variant?: TextVariant;
  color?: string;
  align?: 'left' | 'center' | 'right';
}

const URDU = /[؀-ۿ]/;
// Right-to-left mark: makes Android lay the line out right to left even when it starts with an
// English medicine name, so mixed Urdu and English reads in the right order.
const RLM = '‏';
const BOLD_URDU = new Set<TextVariant>(['display', 'title', 'heading', 'bodyStrong']);

function ownText(children: ReactNode): string {
  if (typeof children === 'string') return children;
  if (Array.isArray(children)) return children.filter((c) => typeof c === 'string').join('');
  return '';
}

function withRtlMark(children: ReactNode): ReactNode {
  if (typeof children === 'string') return children.startsWith(RLM) ? children : RLM + children;
  if (Array.isArray(children)) return [RLM, ...(children as ReactNode[])];
  return children;
}

export function Text({ variant = 'body', color, align, style, children, ...rest }: TextProps) {
  const colors = useColors();
  const base = [textVariants[variant], { color: color ?? colors.text, textAlign: align }, style];
  if (!URDU.test(ownText(children))) {
    return (
      <RNText style={base} {...rest}>
        {children}
      </RNText>
    );
  }
  // Nastaliq is tall: about twice the font size in line height, or the marks get clipped.
  const flat: TextStyle = StyleSheet.flatten(base) ?? {};
  const fontSize = flat.fontSize ?? 15;
  const urdu: TextStyle = {
    fontFamily: BOLD_URDU.has(variant) ? fonts.urduBold : fonts.urdu,
    fontWeight: 'normal',
    letterSpacing: 0,
    lineHeight: Math.round(fontSize * 2),
    textAlign: flat.textAlign ?? 'right',
    writingDirection: 'rtl',
  };
  return (
    <RNText style={[base, urdu]} {...rest}>
      {withRtlMark(children)}
    </RNText>
  );
}

interface UrduTextProps extends RNTextProps {
  size?: number;
  bold?: boolean;
  color?: string;
}

export function UrduText({ size = 18, bold, color, style, ...rest }: UrduTextProps) {
  const colors = useColors();
  return <RNText style={[urduText(size, bold), { color: color ?? colors.text }, style]} {...rest} />;
}
