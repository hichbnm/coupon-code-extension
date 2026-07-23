// build.js — cross-browser packaging for the MV3 extension.
// Produces dist-ext/<target> unpacked folders for Chrome, Edge, Opera, Firefox (and a
// Safari-ready copy), plus a .zip per target. No mandatory npm deps: zipping shells out
// to the OS (PowerShell Compress-Archive on Windows, `zip` on macOS/Linux); if neither is
// available, the unpacked folder is still produced.
//
// Output goes to dist-ext/ (NOT dist/, which is the backend's tsc output).
// Usage: node build/build.js  (or: npm run build:ext)

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'frontend');
const DIST = path.join(ROOT, 'dist-ext');

// Files/dirs shipped in every package. manifest.json is written separately per target.
// Dev-only artifacts (test/, README.md, STORE_LISTING.md) are intentionally excluded.
// privacy.html is referenced at runtime by popup.js and MUST ship.
const INCLUDE = [
  'background.js', 'content.js', 'privacy.html',
  'options.html', 'options.js',
  'icons', 'lib', 'overlay', 'popup', 'store', 'site-configs', 'utils', '_locales'
];

// Chromium browsers share one identical package.
const CHROMIUM_TARGETS = ['chrome', 'edge', 'opera'];
const ALL_TARGETS = [...CHROMIUM_TARGETS, 'firefox', 'safari'];

function rimraf(p) { if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true }); }

function copyInclude(destDir) {
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of INCLUDE) {
    const s = path.join(SRC, entry);
    if (!fs.existsSync(s)) continue;
    fs.cpSync(s, path.join(destDir, entry), { recursive: true });
  }
}

// Firefox MV3 uses an event page (background.scripts). We keep service_worker too so the
// same file works on Firefox 121+ (which tolerates it) and pre-121 (which uses scripts).
// chrome.* is supported in Firefox, so no code change is needed.
function firefoxManifest(base) {
  const m = JSON.parse(JSON.stringify(base));
  m.background = { scripts: ['background.js'], service_worker: 'background.js' };
  m.browser_specific_settings = {
    gecko: { id: 'couponsaver@example.com', strict_min_version: '109.0' }
  };
  return m;
}

function writeManifest(dir, obj) {
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(obj, null, 2) + '\n');
}

function zipDir(dir, zipPath) {
  rimraf(zipPath);
  try {
    if (process.platform === 'win32') {
      execFileSync('powershell', ['-NoProfile', '-Command',
        `Compress-Archive -Path '${dir}\\*' -DestinationPath '${zipPath}' -Force`], { stdio: 'ignore' });
    } else {
      execFileSync('zip', ['-r', '-q', zipPath, '.'], { cwd: dir, stdio: 'ignore' });
    }
    return true;
  } catch (e) {
    console.warn(`  (zip skipped for ${path.basename(zipPath)}: ${String(e.message).split('\n')[0]})`);
    return false;
  }
}

function build() {
  const base = JSON.parse(fs.readFileSync(path.join(SRC, 'manifest.json'), 'utf8'));
  const version = base.version || '1.0.0';
  rimraf(DIST);
  fs.mkdirSync(DIST, { recursive: true });

  for (const target of ALL_TARGETS) {
    const out = path.join(DIST, target);
    copyInclude(out);
    writeManifest(out, target === 'firefox' ? firefoxManifest(base) : base);
    const zip = path.join(DIST, `coupon-extension-${target}-v${version}.zip`);
    const zipped = zipDir(out, zip);
    console.log(`built ${target}${zipped ? ` -> ${path.basename(zip)}` : ' (folder only)'}`);
  }

  console.log('\nSafari (manual, macOS + Xcode 14+, uses the Chromium build):');
  console.log('  xcrun safari-web-extension-converter dist-ext/chrome \\');
  console.log('    --project-location ./safari-build --app-name "Coupon Extension" \\');
  console.log('    --bundle-identifier com.yourcompany.couponextension --swift --no-open');
  console.log('\ndone. Load unpacked from dist-ext/<target> for Chromium/Firefox.');
}

build();
