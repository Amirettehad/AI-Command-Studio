/* Device Compatibility Checker: real device probes, no guesses. */

export interface DeviceReport {
  webgpu: boolean;
  deviceMemoryGB: number | null;   // navigator.deviceMemory is an approximation
  cores: number | null;
  storageFreeBytes: number | null;
  isMobile: boolean;
  verdict: 'ok' | 'limited' | 'no-webgpu';
}

export async function checkDevice(): Promise<DeviceReport> {
  const nav = navigator as Navigator & { deviceMemory?: number };
  let storageFreeBytes: number | null = null;
  try {
    const est = await navigator.storage?.estimate?.();
    if (est && typeof est.quota === 'number' && typeof est.usage === 'number') {
      storageFreeBytes = est.quota - est.usage;
    }
  } catch { /* not available */ }

  const webgpu = 'gpu' in navigator;
  const mem = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null;
  const cores = typeof navigator.hardwareConcurrency === 'number' ? navigator.hardwareConcurrency : null;
  const isMobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);

  let verdict: DeviceReport['verdict'] = 'ok';
  if (!webgpu) verdict = 'no-webgpu';
  else if ((mem !== null && mem < 4) || (storageFreeBytes !== null && storageFreeBytes < 1.5e9)) verdict = 'limited';

  return { webgpu, deviceMemoryGB: mem, cores, storageFreeBytes, isMobile, verdict };
}
