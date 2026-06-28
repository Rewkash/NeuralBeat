import type { CapacitorConfig } from '@capacitor/cli'; 
const config: CapacitorConfig = { 
  appId: 'com.neuralbeat.app', 
  appName: 'NeuralBeat', 
  webDir: 'dist', 
  server: { 
    androidScheme: 'https', 
  }, 
  plugins: { 
    StatusBar: { 
      backgroundColor: '#0E1116', 
      style: 'DARK' 
    }, 
    CapacitorSQLite: { 
      iosDatabaseLocation: 'Library/CapacitorDatabase', 
      iosIsEncryption: false, 
    }, 
  }, 
}; 
export default config; 
