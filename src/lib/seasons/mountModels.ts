/**
 * Which mounts have a 3D model, and where it is: `mounts/<displayId>.glb` in the gear
 * bucket (Cloudflare R2), listed in its manifest and uploaded by the wow-export-gear skill
 * (`export-mounts.mjs`, then `upload-r2.mjs`), by the mount's creature display id.
 */
import { useQuery } from '@tanstack/react-query';
import { assetUrl, gearRendersQuery } from '@/lib/seasons/gearRenders';

/** The URL of a mount's GLB, by its creature display id */
export const mountModelUrl = (displayId: number) => assetUrl(`mounts/${displayId}.glb`);

/** The mount's GLB URL when it has one; null while unknown, without one, or with no bucket */
export function useMountModel(displayId: number | null | undefined): string | null {
  const { data } = useQuery(gearRendersQuery());
  return displayId && data?.mounts.has(displayId) ? mountModelUrl(displayId) : null;
}
