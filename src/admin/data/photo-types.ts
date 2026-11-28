/**
 * Copy of the interface agreed with package E (src/admin/photos/PhotoManager.tsx), written out
 * here so the data layer does not depend on E's file existing. Keep identical to the brief.
 */
export interface ProcessedPhoto {
  full: Blob;
  thumb: Blob;
  ext: 'webp' | 'jpg';
  width: number;
  height: number;
  bytes: number;
}
export interface PhotoStore {
  upload(productId: string, file: ProcessedPhoto, sortOrder: number): Promise<{ id: string; path_thumb: string; path_full: string }>;
  remove(imageId: string): Promise<void>;
  reorder(productId: string, imageIds: string[]): Promise<void>;
  url(pathThumb: string): string;
}
export interface PhotoManagerHandle {
  uploadPending(productId: string): Promise<{ ok: number; failed: number }>;
  hasPending(): boolean;
}
