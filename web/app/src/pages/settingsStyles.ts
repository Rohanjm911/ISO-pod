/*
 * Grouped inset rows, the settings idiom the app uses elsewhere: the
 * Extension, Settings, Discord and Listen Together pages.
 */

const row = 'settings-row relative flex items-center justify-between px-4 py-3 type-title-3 hairline-[16px]';
const integration = 'settings-row relative grid items-center gap-x-3 px-4 py-3 type-title-3 hairline-[52px]';
const field =
  'settings-input w-full sm:w-[min(260px,46vw)] flex-none rounded-[8px] border border-transparent bg-quaternary px-3 py-1.5 type-body text-primary placeholder:text-tertiary focus:outline-none focus:ring-2 focus:ring-key/50 transition-[border-color,box-shadow,background-color]';

export const settingsUi = {
  /** The page title and its rows as one column, centred in the page. */
  centered: 'mx-auto max-w-[calc(720px+2*var(--body-gutter))]',
  body: 'mx-(--body-gutter) mt-5 mb-[120px] max-w-[720px]',
  group: 'settings-group overflow-hidden rounded-[14px] border border-divider/70 bg-quinary/80 backdrop-blur-md shadow-sm',
  sectionHeader: 'settings-section-header mx-4 mt-7 mb-2.5 type-subhead-emphasized uppercase tracking-wider text-secondary',
  footer: 'mx-4 mt-2.5 type-callout leading-relaxed text-secondary',

  row,
  /** A row holding a switch, a select or a field: the whole row is its label. */
  controlRow: `${row} flex-wrap sm:flex-nowrap cursor-pointer gap-x-4 gap-y-2`,
  rowText: 'flex min-w-0 flex-1 flex-col gap-0.5',
  rowDetail: 'type-callout leading-snug text-secondary',
  value: 'inline-flex items-center gap-1.5 text-right type-body-reduced text-secondary',
  dot: 'size-2 rounded-full bg-green',

  /** Download rows: browser logo, title and detail, chevron. */
  download:
    'relative grid grid-cols-[28px_minmax(0,1fr)_auto] items-center gap-x-4 px-4 py-[11px] hover:bg-quinary hairline-[60px]',
  updateDot: 'size-2.5 justify-self-center rounded-full bg-key',
  downloadText: 'flex min-w-0 flex-col gap-0.5',
  downloadTitle: 'type-title-3-emphasized text-key',
  downloadDetail: 'type-body text-secondary',
  chevron: 'text-tertiary',
  steps: 'mx-4 mt-2.5 list-decimal ps-[18px] type-body-tall text-secondary [&>li+li]:mt-1',

  /** Integration rows: a coloured app-icon square, the name, the state. */
  integration: `${integration} grid-cols-[24px_minmax(0,1fr)_auto]`,
  /** An integration row without the icon square. */
  integrationPlain: `${integration} grid-cols-[minmax(0,1fr)_auto]`,
  integrationIcon: 'grid size-6 place-items-center rounded-[6px] text-white',
  integrationName: 'min-w-0',
  /** Settings: an integration row that opens a page of its own. */
  linkRow: 'w-full cursor-pointer text-start transition-colors duration-150 hover:bg-quaternary',
  /** A row's own action, after its status (Connect, Disconnect). */
  inlineButton: 'ml-2 rounded-[12px] bg-quaternary px-2.5 py-[3px] type-callout-emphasized text-primary transition-all active:scale-95 hover:brightness-110 disabled:opacity-50 cursor-pointer',
  inlineLink: 'text-key',

  switch: [
    'relative h-[22px] w-[38px] flex-none cursor-pointer appearance-none rounded-[11px] bg-quaternary transition-[background-color] duration-200 checked:bg-green',
    'after:absolute after:top-0.5 after:left-0.5 after:size-[18px] after:rounded-full after:bg-white after:shadow-[0_1px_3px_rgb(0_0_0/0.3)] after:transition-[translate] after:duration-200 checked:after:translate-x-4',
  ].join(' '),
  input: field,
};
