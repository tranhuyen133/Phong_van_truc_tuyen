/** Link trông như nút (Button chỉ dành cho <button>). Cỡ md 40px, lg 44px theo quy tắc L6. */
const BASE =
  'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md px-4 font-label text-label-lg transition-colors duration-state-change ease-state-change focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

export const LINK_PRIMARY = `${BASE} h-10 bg-primary text-on-primary hover:bg-primary-text`;
export const LINK_SECONDARY = `${BASE} h-10 border border-outline bg-surface-container text-on-surface hover:bg-surface-container-low`;
export const LINK_PRIMARY_LG = `${BASE} h-11 px-6 bg-primary text-on-primary hover:bg-primary-text`;
export const LINK_SECONDARY_LG = `${BASE} h-11 px-6 border border-outline bg-surface-container text-on-surface hover:bg-surface-container-low`;
