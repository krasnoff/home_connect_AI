import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

type LiteRtLm = {
  initialize: (modelUri: string) => Promise<string>;
  sendMessage: (session: string, text: string) => Promise<string>;
  dispose: (session: string) => Promise<void>;
};

export const liteRtLm = Platform.OS === 'android'
  ? requireOptionalNativeModule<LiteRtLm>('LiteRtLm')
  : null;

export const runtimeUnavailable = Platform.OS === 'android'
  ? 'LiteRT-LM needs a new Android development build. Run npx expo run:android, then open this screen again.'
  : 'On-device FunctionGemma chat is currently available in the Android app. iOS and web inference are not configured.';
