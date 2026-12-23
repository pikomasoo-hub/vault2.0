// Capacitor wrapper configuration. The Android shell loads the live YungAdz Vault web app
// so encryption still happens inside the device WebView and updates ship instantly.
const config = {
  appId: "com.yungadz.vault",
  appName: "YungAdz Vault",
  webDir: "www",
  server: {
    url: "https://yungadz-vault.vercel.app",
    cleartext: false,
  },
  android: {
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1400,
      launchAutoHide: true,
      backgroundColor: "#0c0a09",
      androidScaleType: "CENTER_CROP",
      showSpinner: false,
      splashFullScreen: true,
      splashImmersive: false,
    },
  },
};

export default config;
