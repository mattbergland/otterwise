<!-- source: Otterwise original identity v2 -->
# Otterwise

A late-night terminal meets a printed quiz. The original game's compact category-first layout inspires the pacing; Otterwise pairs deep navy with bright blue.

## Tokens

| Token | Value | Use |
| --- | --- | --- |
| canvas | `#0d1424` | Full viewport, browser theme color, favicon background |
| panel | `#141f35` | Game card, result blocks |
| surface | `#1b2b47` | Inputs, raised controls |
| ink | `#edf3ff` | Primary copy |
| muted | `#b0bfda` | Secondary copy |
| dim | `#92a5c8` | Utility labels |
| border | `#354969` | Panel, input, navigation and day grid edges |
| accent | `#83aaff` | Active state, logo glyph, primary controls |
| success | `#8ee6ff` | Correct answers |
| warning | `#f0cf85` | Close enough |
| danger | `#ff9f9d` | Incorrect answers |
| radius | 12px / 18px | Controls / panels |

Use locally hosted Space Grotesk (400–700) for body and titles and Space Mono (400) for technical metadata, keys, scores, and share text. A tiny local Noto Color Emoji subset renders the share symbols consistently. Type scale: 11/12px utility, 14/16px body, 20–24px category clues, 32–54px headings. Use tight tracking on display text, 0.1em spacing and uppercase on metadata labels.

Use an 8px spacing rhythm and outer container up to 1056px. Center the quiz at up to 760px. Header: line-drawn otter mascot, wordmark, and utility navigation. Allow navigation to stack on small screens; never horizontally scroll the game. Aim for 44px control heights. Question text sits in an unbroken reading flow with subdued ✦ separators. Progress is a row of ten segments. The input and actions are inside the same panel; reveal replaces that panel with the result and reference links. Results use a two-column layout on large screens and a single column on mobile.

Avoid gradients, unrelated illustration, and heavy motion. Use the single blue accent outside semantic states; panels rely on a fine outline and slight color separation. Keep the correct state sky blue, the incorrect state coral, and close enough amber. Keyboard focus must be visible. High scores may trigger a brief confetti burst unless disabled or reduced motion is preferred.

The social card uses the same palette and otter glyph, with the wordmark set in Space Mono. Color tokens and the otter path live in `app/brand.ts` for use by the page, favicon, and social card.
