# Seawaves Academy design system

Light theme only in Release 1 (decided 2026-12-23; dark mode is not planned, so don't build one).

- **Tokens:** `design/tokens/seawaves.tokens.json` (DTCG 2025.10). Run `npm run tokens` after an edit; it writes `app/tokens.css`.
- **Components:** `components/ui/*`. See them all at `/styleguide` with `npm run dev`. It is a 404 in production.
- **Visual loop:** `npm run shots -- styleguide programs` (no leading slash) saves 390 and 1280 px screenshots and axe results to `shots/`.

## Direction

| Direction | Idea | Suits | Risk |
|---|---|---|---|
| **Waterline (chosen)** | Navy "water" at the top of every page, meeting white content at one wave edge. Heavy rounded headings, plain body text, double-keyline focus ring taken from the crest. | Parents on phones: strong brand in the header, calm reading and forms below it. | The wave turns into decoration if it is repeated everywhere. |
| Matchday crest | Thick keylines, all-caps type, badge shapes and jersey numbers throughout. | Older players, posters. | Loud and tiring on forms and admin tables. |
| Open water | Pale foam backgrounds, thin type, soft gradients. | A calm information site. | Generic, and the heavy crest looks pasted on. |

**Why Waterline:** it carries the club's name and idea in one move, and leaves forms and lists plain, which is where parents and the committee do their work.

**Rules that follow from it**
- One waterline per page, at the bottom of `PageHeader` or the Home hero. `EmptyState` is the only other place a wave appears.
- Sky blue (`accent`) and flag red (`flag`) are for graphics only. Neither is readable as text on white.
- Headings use Baloo 2 at weight 800. Everything else is Inter.
- Motion is 150 to 220 ms and only answers an action. Reduced motion turns it off.

## Tokens in use

Tailwind's own palette and scales are switched off, so only these names work. `bg-blue-500` or `p-7` produce nothing.

| Kind | Names |
|---|---|
| Surfaces | `page` `raised` `tint` `tint-soft` `navy` `navy-deep` |
| Text | `heading` `ink` `ink-muted` `link` `link-hover` |
| Lines | `line` (decorative) `line-control` (inputs, 3:1) |
| Actions | `action` `action-hover` `on-action` `danger` `danger-hover` `on-danger` `disabled` `on-disabled` |
| Status | `success` `warning` `danger` `info`, each with `-tint` |
| Graphics | `accent` `accent-soft` `flag` |
| Spacing | 0 1 2 3 4 5 6 8 10 11 12 16 20 24 (× 4px). 11 is 44px, the smallest touch target. |
| Type | `sm` `base` `lg` `xl` `2xl` `3xl` `4xl` `5xl`, line height included |
| Radius, shadow | `sm` `md` `lg` `full`; `card` `lift` `dialog` |
| Width | `max-w-form` `max-w-prose` `max-w-page` `max-w-dialog` |

**On navy:** put `data-surface="navy"` on the container (`Section surface="navy"` and `PageHeader` do it). The same names then resolve to readable colours, so there are no "on dark" variants. `data-surface="light"` switches back for a light panel inside.

`tests/unit/tokens.test.ts` checks that the CSS is up to date and that text, border and focus pairs meet WCAG 2.2 AA.

## Standard patterns

| Pattern | Standard | Component | Do not |
|---|---|---|---|
| Page top | Navy header with the only `h1`, one sentence, at most one primary action | `PageHeader` | Add a second `h1` or a second wave |
| Page band | Full-width band with an `h2` | `Section` | Nest boxes in boxes |
| Action | One `primary` per screen, the rest `secondary` | `Button`, `ButtonLink` | Use `danger` outside a confirming dialog |
| Waiting | `loading` with a `loadingLabel` | `Button` | Disable the button while it works |
| Form field | Visible label, help, inline error. Optional fields say so; the rest are required. | `Field` + `Input`, `Textarea` or `Select`; `Checkbox` alone | Use a placeholder as the label |
| Status | One word and colour per database status | `StatusBadge`; `Badge` for anything else | Invent another word for a status |
| Linked card | One link in the heading covers the card | `Card interactive` + `CARD_LINK` | Wrap a card in a link |
| Loading list | Skeletons in the cards' place | `CardSkeleton` | Show a full-page spinner |
| Nothing to show, or failed to load | Says what to do next | `EmptyState`, `tone="error"` | Leave a blank area |
| Confirm something destructive | Title asks the question, the button repeats the verb. Close button, Esc and backdrop all cancel. | `Dialog` | Use `window.confirm` |
| Result of an action | Success leaves after 8 s, errors stay | `useToast()` | Use a toast for form errors |
| A message about something on this page | Stays in place, next to it | `Notice` | Use a toast, or a coloured box of your own |
| One answer out of a few | Label, help and error included | `RadioGroup` | Wrap it in a `Field`, or preselect an answer |
| Rows to compare | Hide columns on phones and repeat them under the first one | `Table`, `Th`, `Td`; `Pager` past 50 rows | Let a table scroll sideways |
| On or off, saved at once | Turning on something risky asks first in a `Dialog` | `Switch` | Use it inside a form with a Save button |
| Narrow a list | Links, so the result can be shared | `FilterLinks` | Filter with script only |
| Program in a list | Cover or age colour, state, title, facts | `ProgramCard`, `EnrollBadge` | Build another program card |
| Last band of a public page | One next step above the footer | `CtaBand` | Repeat a primary action the page already has |
| Text inside a band or card | Drops the outer margins | `Prose` | Fix margins by hand |
| Short topics without links | Heavy rule and a heading | `RuledList` | Use cards that look clickable |
| Photo that may still be missing | 16:9 with a caption | `PhotoSlot` | Show anyone who can be recognised |
| Navigation | Crest, links, one Menu button below 1024px | `Nav`, `AdminNav` (both `NavBar`) | Build another bar |

A new pattern goes in once, as a new file in `components/ui/`, with a row here.

**Persona differences:** Parent and Admin get different links and content. Look, words and behaviour are the same.

## Words

| Action | Say | Not |
|---|---|---|
| Join a program | Enroll now | Register, Sign up |
| Join when full | Join waitlist | |
| See the list | See programs | Learn more |
| Reach the club | Contact us | Get in touch |
| Ask the club something | Send question | Submit |
| After enrolling | Enroll another child | |
| Pass a page on | Share | |
| Keep edits | Save | Submit, Update |
| New program | Create program | Add, New |
| Make a program public | Publish | Go live |
| Stop taking enrollments | Close enrollment | Deactivate |
| Take a program off the site | Archive program | Delete |
| Remove a family's data | Delete enrollment | Remove |
| Answered an inquiry | Mark contacted | Resolve |
| Download a list | Export CSV | |
| Back out | Cancel | Never mind |
| Retry | Try again | |
| Session | Sign in, Sign out | Log in |

- Program statuses: Draft, Open, Closed, Archived. Parents may also see Full and Deadline passed.
- Enrollment statuses: Enrolled, Waitlist, Check age, Cancelled.
- Say "child", not "kid" or "player", when talking to a parent about theirs.
- Errors say what is wrong and how to fix it. Sentence case everywhere.

## Privacy in the interface

No identifiable children in the interface, screenshots or sample data. Use `ZZLEAK_` or plainly fictional values.

## Crest

`public/logo.png` is the owner's file with its off-white background made transparent, because the background showed as a box on navy. Nothing inside the crest was changed. The untouched original is `design/brand/logo-original.png`.
