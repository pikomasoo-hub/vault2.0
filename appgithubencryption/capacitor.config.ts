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
};

export default config;
