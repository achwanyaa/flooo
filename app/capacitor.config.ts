import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.flooo.app',
  appName: 'Flooo',
  webDir: 'dist',
  backgroundColor: '#120e15',
  ios: {
    contentInset: 'never',
    preferredContentMode: 'mobile',
    scrollEnabled: true,
  },
  android: {
    backgroundColor: '#120e15',
    allowMixedContent: false,
  },
  plugins: {
    Keyboard: {
      resize: 'native',
      resizeOnFullScreen: true,
    },
    SplashScreen: {
      launchAutoHide: false,
      backgroundColor: '#120e15',
      showSpinner: false,
      androidScaleType: 'CENTER_CROP',
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#120e15',
      overlaysWebView: true,
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_flooo',
      iconColor: '#f35f7f',
    },
  },
}

export default config
