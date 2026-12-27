# Shelfiee design system (as it exists in the code today)

Extracted read-only from the repository. Nothing here is a proposal: every value comes from `src/theme/tokens.ts`, `src/components/ui/*` and the screens in `src/app`.

## 0. Stack and styling approach

| | |
|---|---|
| Framework | Expo SDK 57, React Native 0.86 (React 19) with react-native-web (one codebase for Android, iOS and web) |
| Routing | expo-router (file-based, `src/app`) |
| Data | Supabase + TanStack Query |
| Styling | React Native `StyleSheet` and inline style objects driven by theme tokens. No CSS files, no Tailwind, no CSS variables in the app. |
| Theme | `ThemeProvider` in `src/theme/index.tsx`: light, dark or "Auto" (follows the phone). Chosen in Profile, Appearance. Exposes `colors`, `layer`, `spacing`, `radius`, `typography`, `shadow`, `scheme`. |
| Icons | Ionicons, a font subset (`assets/fonts/ionicons-subset.ttf`, glyph map in `src/components/ioniconsGlyphs.ts`). Rebuild with `scripts/build-icon-font.py` when adding names. |
| Font | No custom font is loaded. Text uses the platform system font (San Francisco on iOS, Roboto on Android, the browser system stack on web). Only the share-image canvas names `Inter, system-ui, -apple-system, 'Segoe UI', sans-serif`. |
| Languages | Uzbek (default), Russian, English. Keys in `src/lib/i18n/locales/{uz,ru,en}.ts`. |
| Other front ends | `landing/` (shelfiee.uz marketing page) and `admin/` (admin dashboard) are separate web projects with their own CSS. They are not covered here. |

Palette name in code: **"Forest & Gilt"**. Deep forest green primary, a gilt (gold) accent used sparingly, white page with neutral greys in light mode, Chrome-style neutral dark greys with a mint primary in dark mode.

## 1. Design tokens

### 1.1 Colour (light | dark)

`background` and `surface` are intentionally equal in both modes so cards and the tab bar never read as a second page colour. Contrast pairs are enforced by `src/theme/palette.test.ts`.

| Token | Light | Dark | Used for |
|---|---|---|---|
| background | `#FFFFFF` | `#202124` | Page |
| surface | `#FFFFFF` | `#202124` | Cards, tab bar base |
| surfaceSunken | `#F2F2F2` | `#303134` | Fields, bars, neutral chips, hover |
| surfaceRaised | `#FFFFFF` | `#292A2D` | Cards in dark mode |
| surfaceRaised2 | `#F6F6F6` | `#35363A` | Icon tiles, selected segments |
| border | `#E7E7E7` | `#3C4043` | Hairlines, card borders |
| borderStrong | `#D4D4D4` | `#4D5156` | Secondary button border |
| text | `#18221D` | `#E8EAED` | Primary text |
| textMuted | `#55625B` | `#9AA0A6` | Secondary text, labels |
| textSubtle | `#76827B` | `#8A8F94` | Hints, chevrons |
| textInverted | `#FCFAF5` | `#0B1F17` | Text on primary |
| primary | `#1F5C4A` | `#78C8A4` | Primary actions, links, progress |
| primaryHover | `#174A3B` | `#8DD4B3` | Primary pressed and hover |
| primarySoft | `#DFEDE6` | `#25382F` | Tint buttons, soft chips, avatar fallback |
| primaryOnSoft | `#14412F` | `#A9DCC3` | Text on primarySoft |
| accent | `#A98427` | `#E2C37C` | Stars, gold highlights (icons) |
| accentSoft | `#FBF3DC` | `#342E1A` | Gold chip and card background |
| accentOnSoft | `#80621A` | `#E2C37C` | Gold text on accentSoft |
| info | `#33607F` | `#8DB6D9` | Wishlist ("want to read") |
| infoSoft | `#DDE8F0` | `#25313C` | Info chip background |
| hero | `#143F32` | `#1F4A3C` | Deep green focal card |
| onHero | `#F4F2E9` | `#EEF2EF` | Text on hero |
| heroAccent | `#EBCB7F` | `#EBCB7F` | Gold button on hero |
| onHeroAccent | `#2A2108` | `#2A2108` | Text on heroAccent |
| success / successSoft | `#2A7048` / `#DDEEE3` | `#7CC298` / `#243628` | Finished, ok |
| danger / dangerSoft | `#B03A2E` / `#F8E1DD` | `#EE8A7B` / `#3E2724` | Errors, destructive |
| warning / warningSoft | `#8A5C10` / `#F8ECD0` | `#E0AE55` / `#33270F` | Warnings |
| overlay | `rgba(16,28,22,.45)` | `rgba(0,0,0,.6)` | Sheet backdrop |
| skeleton | `#EBEBEB` | `#303134` | Loading placeholders |

**Layer map** (`theme.layer`): in light mode `card`, `floating`, `control`, `field` and `bar` are all `surface`. In dark mode `card`, `control` and `bar` are `surfaceRaised` (`#292A2D`), and `floating` and `field` are `surfaceRaised2` (`#35363A`).

**Fixed colours outside the palette**
- Book cover placeholders (`BookCover.tsx`), chosen by title: forest `#1F5C4A`, wine `#7A2635`, indigo `#2B3A67`, sienna `#8A4B1F`, plum `#3E3A5E`, teal `#2F5D62`, umber `#5B4A2E`, slate `#4A4F57`. Cover text `#FFFDF8`, gilt rule `#E0C179`, spine strip `rgba(0,0,0,.22)` 6 px wide.
- Shelf (`Shelf.tsx`): block `#DDE9E2` (dark `#1B3F33`), radius 22, plank `#B88C52` with top border `#D3AA6F`, shadow `#000` at .35.
- Year-story banner (`YearBanner.tsx`): fill `#FF6B35`, circles `#FFD23F` (45%) and `#C2185B` (30%), white text, white play button with `#FF6B35` icon.
- Stats page (`reading/stats.tsx`): hero `#17493B`, gold `#E2C37C` with ink `#2A2108`, blue block `#2358C4` (glow `#5B8FF0`), goal tile `#5A3FC4`, genre colours `#6D4BD8 #2E6FE0 #E5602A #EE4B5A #2B9A6E #D99A2B`.
- Reading tab goal cards (`SoftCard`): first spine red `#D64550`; the daily card uses the green block tones and the year card the gold (`accentSoft`) tones; primary round actions use `#1F5C4A` with white.

### 1.2 Typography

| Variant | Size / line height | Weight |
|---|---|---|
| display | 30 / 36 | 700 |
| title | 22 / 28 | 700 |
| heading | 18 / 24 | 600 |
| body | 16 / 23 | 400 |
| bodyStrong | 16 / 23 | 600 |
| label | 14 / 20 | 500 |
| caption | 13 / 18 | 400 |
| micro | 11 / 15 | 600 |

Family: platform system font. Numbers that tick (timer, percentages) use tabular numerals where set. `Text` takes `variant`, `color` (any palette name), `align`, `muted`.

### 1.3 Spacing (4 pt grid)
`xs 4`, `sm 8`, `md 12`, `lg 16`, `xl 24`, `2xl 32`, `3xl 48`, `4xl 64`. Screen side padding is `lg` (16) on phones.

### 1.4 Radius
`sm 6` (covers), `md 10` (buttons, fields), `lg 14` (cards), `xl 20` (large tiles, sheets), `pill 999` (chips). One-offs: shelf block 22, round icon buttons 40 or 44 wide, tab bar "+" button is fully round (60 px).

### 1.5 Shadow
- `card`: `#0E1A14`, opacity .06, blur 10, offset (0, 2), elevation 2
- `raised`: `#0E1A14`, opacity .12, blur 20, offset (0, 6), elevation 6

### 1.6 Breakpoints and content widths
Breakpoints: `sm 0` (phones), `md 600`, `lg 900`, `xl 1200`. Content max widths by page type (`Screen size`): `form 600`, `page 800`, `detail 960`, `browse 1200`. Phones are always narrower than all of them. Wide layouts (`isWide`) switch buttons to the compact heights below and use the web sidebar layout (`(tabs)/_layout.web.tsx`).

### 1.7 Component sizing constants
- Button heights: sm 36, md 46, lg 54 (wide screens: 32, 40, 46); horizontal padding 12 (sm) or 16; wide min width 120.
- Text field: min height 46 (multiline 108), radius 10, 1 px border.
- Tab bar row: 60 px, active indicator is a 3 px bar at 22% inset on the top edge, labels 11 px.
- Round header icon button: 40 px circle, 1 px border.

## 2. Component inventory

### 2.1 Base components (`src/components/ui`)

**Button** `title`, `variant` (primary | secondary | tint | ghost | danger), `size` (sm | md | lg), `icon`, `iconPosition` (leading | trailing), `loading`, `fullWidth`, `block`, `disabled`, plus Pressable props.
- primary: `primary` fill, `textInverted` text. Pressed and hover: `primaryHover`.
- secondary: `layer.control` fill, 1 px `borderStrong`, `text`. Pressed and hover: `surfaceSunken`.
- tint: `primarySoft` fill, `primaryOnSoft` text. Pressed: `primaryOnSoft` fill. Hover dims to 85%.
- ghost: transparent, `primary` text. Pressed and hover: `surfaceSunken`.
- danger: `dangerSoft` fill, `danger` text. Pressed: `danger` fill.
- States: disabled 50% opacity; loading shows a spinner in place of the label and counts as disabled; label uses `label` (sm) or `bodyStrong`.

**Card** `padded` (default true, 16), `onPress`. 1 px `border`, radius 14, `layer.card` fill, clipped. Pressable cards: hover fills `surfaceSunken` (light) or `surface` (dark), pressed 80% opacity. Companions: `Divider`, `SectionHeader` (`title`, `icon`, `action`), `ListRow` (`label`, `value`, `icon`, `onPress`, `destructive`, `disabled`, `trailing`; chevron when pressable; disabled 50%).

**Chip** `label`, `selected`, `onPress`, `icon`, `readOnly`, `tone` (neutral | primary | success | warning | danger | gold | info), `dotColor`, `count`. Pill shape; interactive padding 8 x 14 with `label` text, read-only padding 4 x 8 with `micro` text. Selected is solid `primary` (light) or `primarySoft` (dark). Pressed 70%, hover 85%. `ChipRow` is a horizontally scrolling row with `sm` gaps.

**TextField** `label`, `labelAccessory`, `hint`, `error`, `trailing`, `containerStyle`, plus TextInput props. Password fields get an eye toggle. Error text in `danger`, hint in `textSubtle`, label in `textMuted`. The focus ring is the border colour only (web outline removed).

**Select** generic over string values: `label`, `placeholder`, `value`, `options` (`value`, `label`, `detail`), `onChange`, `clearable`, `clearLabel`, `disabled`, `hint`, `error`, `onAddNew`, `addNewLabel`. A field-shaped trigger with chevron opens a Sheet with checkmarked options; disabled 50%, hover 92%, pressed 85%.

**Sheet** `visible`, `onClose`, `title`, `maxHeightRatio` (0.85), `scrollRef`. Centred card on a dimmed backdrop on every screen size (it no longer rises from the bottom), heading title and a close X; aligns to the bottom edge while a field is focused so the keyboard does not cover it.

**Toggle** `label`, `hint`, `value`, `onChange`, `disabled` (50%). **Rating** `value` (0 to 5, null), `onChange`, `size` (28), `readOnly`; gold stars, pressed scales to .92. **Avatar** `uri`, `name`, `size` (44); fallback is initials on `primarySoft` in `primaryOnSoft`. **Skeleton** `width`, `height`, `radius`, with `SkeletonGroup`, `BookRowSkeleton`, `ScreenSkeleton`. **EmptyState** `icon`, `title`, `body`, `actionLabel`, `onAction`, `tone` (neutral | error); `LoadingState` `label`. **Screen** `scroll`, `padded`, `size`, `footer`, `scrollTopKey`; **BackHeader** `onBack`, `right`, `label`, `size`, with `HeaderIconButton` (chevron-back, pencil-outline, trash-outline, settings-outline; `tone` default or danger). **Text** as in 1.2.

### 2.2 Shared components (`src/components`)

| Component | Purpose and states |
|---|---|
| MobileTabBar | Bottom bar: Reading, Library, round green "+" (Add), Exchange (Discover), Profile. Active tab: bold dark label plus top indicator bar. |
| BookCover | Real image or generated cover (colour by title, spine strip, gilt rule, title and author). Loading shows `skeleton`. |
| BookCard, BookGridCard, BookCompactRow, BookTableRow | One book in list, gallery, compact and table views (Library view and sort sheet). Status chip, star rating, format chips, listing badge. |
| Shelf | Green shelf block with a wooden plank under each row of covers. Used by Finished, Yearly goal and the Reading tab. |
| FinishedTile | Cover tile with a check badge for finished books. |
| Block | Shared coloured block with two soft circles (stats and Reading cards). |
| YearBanner | Orange "year story" banner with play button. |
| ProgressRing, DonutRing, TopProgressBar | Circular and linear progress; the top bar is a thin animated strip. |
| ProgressSheet, FinishDateSheet, YearGoalSheet, StartOtherBookSheet, InviteSheet, ListingSheet, PhotoManager | Task sheets built on `Sheet`. |
| FinishCelebration | Full-screen finish ceremony: cover on a shelf, confetti, stats, star rating. Tap skips; honours reduced motion. |
| ReaderRow | Reader with avatar and online dot, name, numbers line, "reading" pill (time left, or time read for open timers), action. |
| CoMembersRow, ListingCard, ListingRow | Shared reading members; exchange listing card and row. |
| PlanYearField, AuthorsField, CategoryPicker | Specialised inputs. |
| DialogHost, UpdateAvailableModal, InstallAppPrompt, OfflineBanner, ErrorBoundary, AppRefresh, WebFocusFix | App-level dialogs, banners and web glue. |
| booksShare/* | Share-as-images sheet, cards and exporters. yearReview/* is the year story. |

**State coverage that exists in the code:** hover (web only), pressed, disabled (50%), loading (Button spinner, Skeleton, LoadingState), empty (`EmptyState`, per-screen empty copy), error (`EmptyState tone="error"`, field errors, offline banner).

## 3. Screens and routes

Tabs live in a PagerView on native and a sidebar/top layout on wide web. The phone bottom bar has Reading, Library, Add, Exchange, Profile. Wishlist is reached from the Library header (heart).

### 3.1 Tabs

| Route | Layout | Primary actions | Key sections |
|---|---|---|---|
| `(tabs)/index` Reading ("Mutolaam") | Single column, title row with three round buttons (readers, add, stats) | Read (timer), Update progress, set goals, open readers and stats | Year banner, "Reading" tab with big book cover, title, progress bar with start date and pages, two buttons; daily goal card (green) and year goal card (gold), each a single button; "Finished" shelf with "All" link; friends reading; empty state with two doors (my shelf, another book) |
| `(tabs)/library` ("Kutubxonam") | Title with count, three round buttons (wishlist, view and sort, select) | Search, filter by status, change view and sort, open book, multi-select | Search field, status chips with counts, book list (cover, title, author, status chip, rating); gallery, compact and table views |
| `(tabs)/wishlist` | Header, add field, list | Add wish, mark bought, edit, share, remove | "My wishes", "Added by family", wish rows, empty state |
| `(tabs)/discover` ("Exchange") | Title, search, filters | Search, filter, switch gallery/list, open listing | Listing cards, filter sheet (category, language, condition, region, district), empty and error states |
| `(tabs)/profile` | Avatar header, grouped list rows | Edit profile, security, language, appearance, import/export, sign out | Header (name, "Reader since"), counts (books, finished, reading), Account, Library, Family, App, Help groups |

### 3.2 Reading flow

| Route | Purpose | Key UI |
|---|---|---|
| `reading/timer` | Reading timer (counts down to goal, or counts up with no goal; keeps running in the background) | Close (minimise), book pill, big time, Pause/Resume, Finish, "Stop without saving"; done view with minutes read, page or percent form, streak and goal percent, "Finish book" |
| `reading/stats` | Reading statistics | Purple streak and goal tile (week, month, year), books-read shelf with "See all", chart cards |
| `reading/finished` | Finished books | Green header with book and page counts, month groups on shelves, share |
| `reading/year`, `reading/yearly-goal` | Year story, yearly goal | Story slides; purple goal header, shelves |
| `readers/index` | Kitobxonlar (readers) | Segments Friends, Global, Requests; search; period chips (week, month, all); ranked rows with "Siz" tag; "N people reading" pill |
| `readers/settings` | Who sees my reading status | Toggles |

### 3.3 Books and exchange

`book/[id]` (detail: cover, status, progress, review, shelf note, listing, edit, delete), `add/index` (search, scan, manual add), `listing/[id]` (public listing), `library/import`, `library/export`.

### 3.4 Account and system

`(auth)/sign-in` (brand panel on wide web; Google, Apple, Telegram buttons, "or use email", email and password, forgot link), `(auth)/sign-up`, `(auth)/forgot-password`, `auth/callback`, `auth/telegram-oidc`, `onboarding`, `settings/profile`, `settings/security`, `settings/household`, `legal/privacy`, `legal/terms`.

### 3.5 Global overlays
Sheets (centred card with backdrop), confirm dialogs (`DialogHost`), `FinishCelebration` (mounted in the root layout), `UpdateAvailableModal`, `OfflineBanner`, `InstallAppPrompt` (iOS and Android web), `TopProgressBar`.

## 4. Files
- Tokens: `src/theme/tokens.ts`, provider `src/theme/index.tsx`
- Base components: `src/components/ui/*`
- Screens: `src/app/**`
- Strings: `src/lib/i18n/locales/*`
- Visual preview of all of the above: `design-artifact/preview.html`
