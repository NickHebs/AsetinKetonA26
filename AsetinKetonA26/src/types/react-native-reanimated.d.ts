// The installed react-native-reanimated package is missing its generated .d.ts files.
// This minimal declaration keeps the app type-safe until the package is reinstalled.
declare module 'react-native-reanimated' {
  import type { ComponentType, ReactNode } from 'react';
  import type { StyleProp, ViewProps, ViewStyle } from 'react-native';

  type Animation = {
    duration(ms: number): Animation;
    withCallback(callback: (finished: boolean) => void): Animation;
  };

  export class Keyframe {
    constructor(definitions: Record<string | number, Record<string, unknown>>);
    duration(ms: number): Animation;
  }

  export const Easing: {
    elastic(bounce?: number): unknown;
  };

  export const FadeIn: Animation;
  export const FadeOut: Animation;

  type AnimatedViewProps = ViewProps & {
    entering?: Animation;
    exiting?: Animation;
    style?: StyleProp<ViewStyle>;
    children?: ReactNode;
  };

  const Animated: {
    View: ComponentType<AnimatedViewProps>;
  };

  export default Animated;
}
