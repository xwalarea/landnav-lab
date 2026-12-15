import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.landnav.lab',
  appName: 'LANDNAV LAB',
  webDir: 'dist',
  android: {
    allowMixedContent: true,
  },
};

export default config;
