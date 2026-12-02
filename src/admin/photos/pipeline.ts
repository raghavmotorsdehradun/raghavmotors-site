/**
 * The admin's photo pipeline: the image thread's uniform processor (cut-out, trim, square framing,
 * soft shadow, shared backdrop from src/lib/photo-style.json), so shop photos match the catalogue.
 * Runs in the browser; the first photo that needs the cut-out model downloads it once (~46 MB, cached).
 */
export { processProductPhoto } from './uniform';
export type { UniformResult as ProcessResult, UniformStage as ProcessStage } from './uniform';
