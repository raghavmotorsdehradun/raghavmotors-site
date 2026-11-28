/**
 * Mounts package E's PhotoManager (src/admin/photos/PhotoManager.tsx) with the form's handle,
 * so ProductForm can call uploadPending(id) after a new product is saved.
 */
import type { Ref } from 'preact';
import { PhotoManager } from '../photos/PhotoManager';
import type { PhotoManagerHandle, PhotoStore } from '../data/photo-types';

export interface PhotoSlotProps {
  productId: string | null;
  images: { id: string; path_thumb: string; sort_order: number }[];
  store: PhotoStore;
  max?: number;
  onChange?: () => void;
  handleRef: { current: PhotoManagerHandle | null };
}

export function PhotoSlot({ handleRef, ...props }: PhotoSlotProps) {
  return <PhotoManager {...props} ref={handleRef as unknown as Ref<PhotoManager>} />;
}
