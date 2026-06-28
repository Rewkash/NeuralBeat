import { Capacitor } from '@capacitor/core'
import { Network } from '@capacitor/network'

class PlatformService {
  private isNative = Capacitor.isNativePlatform()
  private isOnline = true

  constructor() {
    if (this.isNative) {
      Network.addListener('networkStatusChange', (status) => {
        this.isOnline = status.connected
      })
    }
  }

  get native() {
    return this.isNative
  }

  get online() {
    return this.isOnline
  }

  get platform() {
    return Capacitor.getPlatform() // 'web' | 'android' | 'ios'
  }

  /** Run code only on mobile */
  onMobile<T>(fn: () => T): T | undefined {
    return this.isNative ? fn() : undefined
  }

  /** Run code only on desktop/web */
  onWeb<T>(fn: () => T): T | undefined {
    return this.isNative ? undefined : fn()
  }
}

export const platform = new PlatformService()
