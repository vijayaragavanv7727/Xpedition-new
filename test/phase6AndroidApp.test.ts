/**
 * XPEDITION Phase 6 — Android Native Bridge, Deep-Link, Security & Manifest Verification Suite
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  XPEDITION_ANDROID_AUTH_CALLBACK_URI,
  XPEDITION_ANDROID_PACKAGE_ID,
  getStatusBarSpecForTheme,
  isAndroidNativeApp,
  isCapacitorNative,
  resolveDeepLinkToAppPath,
} from '../lib/android/nativeBridge';

const ROOT = process.cwd();

async function run() {
  let passed = 0;

  // 1. Package & callback constants
  assert.equal(XPEDITION_ANDROID_PACKAGE_ID, 'com.xpedition.app');
  assert.equal(XPEDITION_ANDROID_AUTH_CALLBACK_URI, 'com.xpedition.app://auth/callback');
  passed++;

  // 2. Non-native SSR/Node environment safely reports false
  assert.equal(isCapacitorNative(), false);
  assert.equal(isAndroidNativeApp(), false);
  passed++;

  // 3. Status bar theme synchronization specs across all 4 effective themes
  assert.deepEqual(getStatusBarSpecForTheme('nature'), {
    backgroundColor: '#F8F7F2',
    iconStyle: 'DARK',
  });
  assert.deepEqual(getStatusBarSpecForTheme('midnight'), {
    backgroundColor: '#0B1220',
    iconStyle: 'LIGHT',
  });
  assert.deepEqual(getStatusBarSpecForTheme('ocean'), {
    backgroundColor: '#EEF6FB',
    iconStyle: 'DARK',
  });
  assert.deepEqual(getStatusBarSpecForTheme('amoled'), {
    backgroundColor: '#000000',
    iconStyle: 'LIGHT',
  });
  passed++;

  // 4. Deep-link resolution: OAuth callback with PKCE code
  assert.equal(
    resolveDeepLinkToAppPath('com.xpedition.app://auth/callback?code=abc123&next=%2Fhome'),
    '/auth/callback?code=abc123&next=%2Fhome'
  );
  // Deep-link resolution: App route
  assert.equal(
    resolveDeepLinkToAppPath('com.xpedition.app://world'),
    '/world'
  );
  assert.equal(
    resolveDeepLinkToAppPath('com.xpedition.app://passport/token_xyz'),
    '/passport/token_xyz'
  );
  // Deep-link resolution: Allowed HTTPS Preview host
  assert.equal(
    resolveDeepLinkToAppPath(
      'https://xpedition-new-git-phase-4b-audit-and-precision-solo-5eb0.vercel.app/class/photosynthesis'
    ),
    '/class/photosynthesis'
  );
  // Deep-link resolution: Untrusted external host MUST be rejected (return null)
  assert.equal(resolveDeepLinkToAppPath('https://evil.example.com/phish'), null);
  assert.equal(resolveDeepLinkToAppPath('javascript:alert(1)'), null);
  passed++;

  // 5. AndroidManifest.xml security hardening checks
  const manifestPath = path.join(ROOT, 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
  const manifest = fs.readFileSync(manifestPath, 'utf8');
  assert.ok(manifest.includes('android:allowBackup="false"'), 'allowBackup must be false');
  assert.ok(manifest.includes('android:usesCleartextTraffic="false"'), 'cleartext must be disabled');
  assert.ok(manifest.includes('android:networkSecurityConfig="@xml/network_security_config"'));
  assert.ok(manifest.includes('android:hardwareAccelerated="true"'));
  assert.ok(manifest.includes('android:scheme="com.xpedition.app"'));
  assert.ok(!manifest.includes('READ_CONTACTS'), 'No invasive contacts permission');
  assert.ok(!manifest.includes('ACCESS_FINE_LOCATION'), 'No invasive location permission');
  passed++;

  // 6. network_security_config.xml enforces HTTPS-only
  const netSecPath = path.join(
    ROOT,
    'android',
    'app',
    'src',
    'main',
    'res',
    'xml',
    'network_security_config.xml'
  );
  const netSec = fs.readFileSync(netSecPath, 'utf8');
  assert.ok(netSec.includes('cleartextTrafficPermitted="false"'));
  passed++;

  // 7. build.gradle version, applicationId, and release debuggable=false
  const buildGradlePath = path.join(ROOT, 'android', 'app', 'build.gradle');
  const buildGradle = fs.readFileSync(buildGradlePath, 'utf8');
  assert.ok(buildGradle.includes('applicationId "com.xpedition.app"'));
  assert.ok(buildGradle.includes('versionName "1.0.1"'));
  assert.ok(buildGradle.includes('versionCode 2'));
  assert.ok(buildGradle.includes('debuggable false'));
  const capConfig = fs.readFileSync(path.join(ROOT, 'capacitor.config.ts'), 'utf8');
  assert.ok(!capConfig.includes("'xpedition-new.vercel.app'"), 'Dev APK must not allowNavigation to old prod');
  passed++;

  // 8. Offline fallback HTML exists and is self-contained
  const offlineHtml = fs.readFileSync(path.join(ROOT, 'android-web-shell', 'offline.html'), 'utf8');
  assert.ok(offlineHtml.includes('You are currently offline'));
  assert.ok(offlineHtml.includes('Retry Connection'));
  passed++;

  console.log(`PASS: phase6AndroidApp (${passed}/${passed} checks passed)`);
}

run().catch((err) => {
  console.error('FAIL: phase6AndroidApp', err);
  process.exit(1);
});
