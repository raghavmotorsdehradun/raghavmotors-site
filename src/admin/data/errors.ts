/**
 * One error type for the whole admin. Everything that throws out of the data layer is an AppError
 * whose `message` is already a plain sentence the brother can read (docs/data-contract.md section 10).
 */
export type ErrKind =
  | 'login' // wrong email or password
  | 'expired' // session ran out: send to login, keep the form
  | 'network' // offline
  | 'denied' // 42501: logged in but not an admin
  | 'duplicate' // 23505
  | 'inuse' // 23503
  | 'invalid' // 23514, 23502
  | 'notfound' // P0002
  | 'other';

export class AppError extends Error {
  kind: ErrKind;
  code?: string;
  constructor(kind: ErrKind, message: string, code?: string) {
    super(message);
    this.kind = kind;
    this.code = code;
  }
}

export const MSG = {
  network: 'No internet. Your changes are kept, tap Retry.',
  expired: 'Your login ran out. Log in again. Your unsaved changes are kept.',
  denied: "Your login doesn't have admin access.",
  duplicate: 'That name or web address is already used.',
  inuse: 'This is still used, so it cannot be removed.',
  invalid: 'One of the values is not allowed. Check the fields and try again.',
  notfound: 'That product no longer exists.',
  other: 'Something went wrong. Nothing was lost. Try again.',
} as const;

/** Postgres check-constraint names (and what they mean) to sentences. */
const CHECKS: [RegExp, string][] = [
  [/products_name_check/, 'Name must be 2 to 120 characters.'],
  [/products_part_number_check/, 'Part number can be 40 characters at most.'],
  [/products_description_check/, 'Description can be 600 characters at most.'],
  [/products_check|alt_part_numbers/, 'You can add up to 10 other part numbers.'],
  [/categories_name_check/, 'Category name must be 1 to 60 characters.'],
  [/categories_description_check/, 'Category description can be 300 characters at most.'],
  [/categories_check/, 'A category cannot be inside itself.'],
  [/brands_name_check/, 'Brand name must be 1 to 60 characters.'],
  [/car_makes_name_check/, 'Car make name must be 1 to 40 characters.'],
  [/car_models_name_check/, 'Car model name must be 1 to 60 characters.'],
  [/year_from_check|year_to_check|car_models_check|fitments_check|_check1/, 'Years must be between 1980 and 2100, and "from" cannot be after "to".'],
  [/product_fitments_note_check/, 'The note can be 80 characters at most.'],
  [/shop_settings_whatsapp_check/, 'WhatsApp number must be 91 followed by 10 digits, like 919719191710.'],
  [/shop_settings_phone_check/, 'Phone number must be 10 to 13 digits.'],
  [/shop_settings_(google_review|justdial_rating)_count/, 'A review count must be a whole number from 1 to 100000.'],
  [/banner_title/, 'Banner title can be 80 characters at most.'],
  [/banner_text/, 'Banner text can be 200 characters at most.'],
  [/slug/, 'Web address can use lowercase letters, numbers and single dashes only.'],
  [/at most 6 photos/i, 'A product can have 6 photos at most.'],
  [/cannot have its own subcategories/i, 'A subcategory cannot have its own subcategories. Only two levels are allowed.'],
  [/has subcategories, so it cannot be moved/i, 'This category has subcategories, so it cannot be moved under another one.'],
];

interface PgLike {
  code?: string;
  message?: string;
  status?: number;
  statusCode?: string | number;
  name?: string;
}

const isNetwork = (e: PgLike) =>
  e.name === 'AuthRetryableFetchError' ||
  /failed to fetch|networkerror|network request failed|load failed|fetch failed/i.test(e.message || '') ||
  (e.status === 0 && !e.code);

export function toAppError(err: unknown): AppError {
  if (err instanceof AppError) return err;
  const e = (err && typeof err === 'object' ? err : { message: String(err) }) as PgLike;
  const msg = e.message || '';
  const code = e.code;
  const status = Number(e.status ?? e.statusCode ?? 0);

  if (isNetwork(e) || (typeof navigator !== 'undefined' && navigator.onLine === false && !code)) {
    return new AppError('network', MSG.network, code);
  }
  if (code === 'PGRST301' || code === 'PGRST303' || status === 401 || /jwt expired|invalid jwt|refresh token/i.test(msg)) {
    return new AppError('expired', MSG.expired, code || '401');
  }
  if (/invalid login credentials|invalid_credentials/i.test(msg) || e.code === 'invalid_credentials') {
    return new AppError('login', 'Wrong email or password. Check them and try again.', 'invalid_credentials');
  }
  if (code === '42501' || status === 403 || /not allowed|row-level security|permission denied/i.test(msg)) {
    return new AppError('denied', MSG.denied, code || '42501');
  }
  if (code === 'PGRST116') return new AppError('notfound', MSG.notfound, code);
  if (code === 'P0002') return new AppError('notfound', MSG.notfound, code);
  if (code === '23505') return new AppError('duplicate', MSG.duplicate, code);
  if (code === '23503') {
    if (/make_id_model_id_fkey/i.test(msg)) return new AppError('inuse', "That model isn't a model of that car make.", code);
    return new AppError('inuse', MSG.inuse, code);
  }
  if (code === '23502') return new AppError('invalid', 'Please fill in the missing field.', code);
  if (code === '23514' || code === '22001' || code === '22003') {
    for (const [re, text] of CHECKS) if (re.test(msg)) return new AppError('invalid', text, code);
    return new AppError('invalid', MSG.invalid, code);
  }
  if (status === 413 || /payload too large|exceeded the maximum allowed size/i.test(msg)) {
    return new AppError('invalid', 'That photo is too big to upload. Try a smaller one.', code);
  }
  return new AppError('other', MSG.other, code);
}

/** Run a supabase-js call and throw an AppError on any problem. */
export async function run<T>(fn: () => PromiseLike<{ data: T; error: unknown }>): Promise<NonNullable<T>> {
  let res;
  try {
    res = await fn();
  } catch (e) {
    throw toAppError(e);
  }
  if (res.error) throw toAppError(res.error);
  return res.data as NonNullable<T>;
}
