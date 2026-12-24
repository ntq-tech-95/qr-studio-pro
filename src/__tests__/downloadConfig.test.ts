import { describe, expect, it } from 'vitest';
import { getDesktopInstallers } from '../utils/downloadConfig';

describe('Desktop Installer Download Config', () => {
  it('provides both Setup and Portable Windows installer entries', () => {
    const installers = getDesktopInstallers();
    expect(installers).toHaveLength(2);

    const setup = installers.find((i) => i.id === 'setup');
    const portable = installers.find((i) => i.id === 'portable');
    expect(setup).toBeDefined();
    expect(portable).toBeDefined();
    expect(setup?.recommended).toBe(true);
    expect(setup?.url).toContain('Setup-x64.exe');
    expect(portable?.url).toContain('Portable-x64.exe');
  });
});
