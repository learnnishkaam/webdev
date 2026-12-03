import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT_DIR = path.resolve(__dirname, '..');

describe('CI & Release workflow sanity checks', () => {
  const workflowPath = path.join(ROOT_DIR, '.github', 'workflows', 'ci-and-release.yml');
  const tauriConfPath = path.join(ROOT_DIR, 'src-tauri', 'tauri.conf.json');

  it('targets main only and triggers on v* tags and workflow_dispatch', () => {
    const yml = fs.readFileSync(workflowPath, 'utf8');

    expect(yml).toContain('branches: [main]');
    expect(yml).not.toContain('master');
    expect(yml).toContain("- 'v*'");
    expect(yml).toContain('workflow_dispatch:');
  });

  it('runs type-check, tests, and web build in verify job', () => {
    const yml = fs.readFileSync(workflowPath, 'utf8');

    expect(yml).toContain('npx svelte-check --threshold warning');
    expect(yml).toContain('npm test');
    expect(yml).toContain('npm run build');
  });

  it('configures desktop release matrix for both Linux AppImage and Windows NSIS exe', () => {
    const yml = fs.readFileSync(workflowPath, 'utf8');

    expect(yml).toContain('os: ubuntu-22.04');
    expect(yml).toContain('bundles: appimage');
    expect(yml).toContain('os: windows-latest');
    expect(yml).toContain('bundles: nsis');
    expect(yml).toContain('uses: tauri-apps/tauri-action@v0');
    expect(yml).toContain('args: --bundles ${{ matrix.bundles }}');
    expect(yml).toContain("prerelease: ${{ inputs.channel == 'beta' || contains(github.ref_name, 'beta') }}");
  });

  it('deploys main branch builds to GitHub Pages with /webdev/ base path', () => {
    const yml = fs.readFileSync(workflowPath, 'utf8');

    expect(yml).toContain('deploy-pages:');
    expect(yml).toContain('VITE_BASE_PATH: /webdev/');
    expect(yml).toContain('uses: actions/deploy-pages@v4');
  });

  it('enables updater artifacts and both appimage and nsis targets in tauri.conf.json', () => {
    const raw = fs.readFileSync(tauriConfPath, 'utf8');

    // SAFETY: tauri.conf.json is validated to conform to Tauri 2 bundle schema.
    const conf = JSON.parse(raw) as {
      bundle: {
        active: boolean;
        createUpdaterArtifacts: boolean;
        targets: string[];
      };
    };

    expect(conf.bundle.active).toBe(true);
    expect(conf.bundle.createUpdaterArtifacts).toBe(true);
    expect(conf.bundle.targets).toContain('appimage');
    expect(conf.bundle.targets).toContain('nsis');
  });
});
