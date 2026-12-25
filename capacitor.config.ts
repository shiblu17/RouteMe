import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.routeme.daily',
  appName: 'RouteMe',
  webDir: 'dist',
  backgroundColor: '#F7F4EE',
  android: {
    allowMixedContent: false,
    backgroundColor: '#F7F4EE',
  },
  server: {
    androidScheme: 'https',
  },
};

export default config;
