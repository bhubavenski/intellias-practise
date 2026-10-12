# Design system

The look of Library Community: light and calm, like a desk with paper on it. White surfaces sit on a
dotted gray canvas, text is near-black and gray, and one warm accent, gold, marks the main action.
The sign-up and log-in page (`/register`) is built from it.

1. [Tokens](#tokens)
2. [Components](#components)
3. [Patterns](#patterns)
4. [Adding to it](#adding-to-it)

## Tokens

The tokens are in [app.css](../../app.css), in `@theme`, so each one is also a Tailwind class.

| Kind | Token | Class | Use |
|---|---|---|---|
| Canvas | `canvas`, `canvas-dot` | `bg-dots`, `bg-canvas` | The dotted background behind content, e.g. the showcase panel. Plain `bg-canvas` for quiet areas, e.g. a tab track or a card. |
| Line | `line` | `border-line` | Borders of white surfaces and dividers. |
| Text | `ink-950`, `ink-700`, `ink-400` | `text-ink-950` ... | Headings and values; body text; hints and labels of secondary data. |
| Accent | `gold-300`, `gold-400`, `gold-500` | `from-gold-300 to-gold-500` | Only the main action of a screen, focus rings and small highlights. Never for text. |
| Shadow | `soft` | `shadow-soft` | Controls: inputs, secondary buttons, the active tab. |
| | `tile` | `shadow-tile` | Small square tiles that hold an icon or a number. |
| | `card` | `shadow-card` | Floating cards. |
| | `cta` | `shadow-cta` | The gold glow of a primary button. |
| Font | `font-display` | | Poppins, for every page. |

Errors use Tailwind's `red` (`text-red-600`, `border-red-300`, `bg-red-50`), and muted halves of
headings use `text-neutral-400`.

Radii: `rounded-xl` for controls, `rounded-2xl` for tiles, `rounded-3xl` for cards.

## Components

| Component | File | What it is |
|---|---|---|
| `Button`, `ButtonLink` | [button.tsx](./button.tsx) | `variant="primary"` (gold) for the one main action of a screen, `"secondary"` (white, bordered) for the rest. `size="md"` or `"lg"`. `ButtonLink` is a router link with the same look. |
| `TextField` | [text-field.tsx](./text-field.tsx) | A label above an input, with an optional icon and a hint, which an error replaces. `type="password"` adds a show/hide button. The input is described by the hint or the error, and marked invalid with an error. |
| `Tabs` | [tabs.tsx](./tabs.tsx) | A segmented tab list: a gray track, the active tab white. The arrow keys, Home and End move between tabs. The caller renders the panel with `tabPanelId(value)` and `tabId(value)`. |
| Icons | [icons.tsx](./icons.tsx) | Line icons, 24×24, `stroke="currentColor"`: size them with `size-*` and color them with `text-*`. |
| `LogoMark` | [logo-mark.tsx](../logo-mark.tsx) | The mark: three books on a shelf, one of them gold. |

## Patterns

- **Two-tone headings.** The first part muted, the second strong: "Start your library",
  "Welcome back, reader". Write it as two spans with a space between them, so screen
  readers read the whole heading.
- **One gold action per screen.** Everything else is a secondary button or a text link.
- **Full-bleed split screens.** A screen with a form fills the window: a showcase panel on the
  dotted canvas on the left, from `lg`, and the form on white on the right, at most `max-w-md`
  wide. On smaller screens the panel is hidden.
- **Messages.** A field's error goes under the field. An error about the whole form goes above its
  button, in a red box with `role="alert"`.

## Adding to it

- Build a new screen from these components first. When something repeats on two screens, move it
  here.
- Add a token to `@theme` instead of repeating an arbitrary value such as `shadow-[...]`. A one-off
  detail of an illustration can stay arbitrary.
- Keep variants in maps (`VARIANTS[variant]`) or named variables, not in nested ternaries.
