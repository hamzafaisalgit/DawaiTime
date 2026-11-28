import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { textVariants, urduText, useColors, type TextVariant } from '@/theme';

interface TextProps extends RNTextProps {
  variant?: TextVariant;
  color?: string;
  align?: 'left' | 'center' | 'right';
}

export function Text({ variant = 'body', color, align, style, ...rest }: TextProps) {
  const colors = useColors();
  return (
    <RNText style={[textVariants[variant], { color: color ?? colors.text, textAlign: align }, style]} {...rest} />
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
