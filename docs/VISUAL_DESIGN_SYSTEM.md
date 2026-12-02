# CINEMAFORGE Visual Design System

**Status:** working design reference  
**Companion:** [Editable Canva Design Bible](https://www.canva.com/d/tyunrx8UPknga7q)  
**Scope:** marketing identity, Production Studio, Motion Studio, and future media tools.

## 1. Design intent

CINEMAFORGE should feel like a professional film-production environment: cinematic, precise, calm under complexity, and visually distinctive without looking like a gaming dashboard.

The interface should make the creative work—not decoration—the focal point. Use depth, lighting, and motion to clarify hierarchy and state.

Principles:
- **Cinematic, not ornamental:** effects serve the story or the user's next action.
- **Creator control:** preserve user-authored material; clearly distinguish suggestions from saved decisions.
- **One system:** marketing, Production Studio, Motion Studio, and future tools share the same brand foundation.
- **Honest state:** never make a planned, blocked, or queued operation look like completed media generation.
- **Offline-first clarity:** make local storage and provider availability visible.

## 2. Brand colour tokens

| Token | Value | Intended use |
|---|---|---|
| `--cf-void` | `#080911` | Brand canvas / page background |
| `--cf-night` | `#090c13` | Studio background |
| `--cf-panel` | `#111824` | Primary panels |
| `--cf-panel-raised` | `#172232` | Raised surfaces / controls |
| `--cf-line` | `#263449` | Borders and separators |
| `--cf-ink` | `#f7f5ff` | Primary text |
| `--cf-muted` | `#9caabe` | Secondary text |
| `--cf-violet` | `#9a6bff` | Primary brand and creation actions |
| `--cf-cyan` | `#73d9ff` | Focus, selected state, information |
| `--cf-gold` | `#f4bd55` | Functional Studio accent only |
| `--cf-success` | `#77d6a1` | Success / available |
| `--cf-danger` | `#ed8c88` | Error / destructive state |

### Accent hierarchy

1. Violet is the main brand/action colour.
2. Cyan is the information, focus, and selected-state colour.
3. Gold is a restrained functional accent in production tools; it must not compete with violet for primary actions.
4. Status must never be communicated by colour alone—pair it with text, iconography, or a label.

The current Production Studio already uses a close dark-slate/violet/cyan palette with a gold accent. Keep that working foundation. Migrate incrementally rather than replacing the palette wholesale.

## 3. Typography

Preferred direction:
- Display and major headings: **Sora** or a close geometric sans-serif.
- Body and interface text: **Manrope** or a neutral sans-serif.
- Technical metadata, timecodes, IDs and parameter values: a legible monospace.

Use system-safe fallbacks. Do not add a remote font dependency to the offline-first app without a deliberate performance and licensing decision.

Hierarchy:
- Page title: 32–44 px desktop; scale down responsively.
- Section title: 18–24 px.
- Body and form content: 14–16 px preferred.
- Supporting labels: 11–12 px where space is constrained.
- Timecodes and metadata: 11–13 px monospace.

Existing micro-labels may remain compact, but essential instructions, form labels, and status messages must remain comfortably readable.

## 4. Components and interaction

### Surfaces
- Use layered dark panels with subtle borders.
- Prefer 12–16 px corner radii for cards and panels.
- Keep shadows broad and low contrast.
- Reserve glass/blur for navigation overlays and focused preview surfaces; avoid applying blur everywhere.

### Buttons
- Primary: violet gradient or solid violet, high-contrast label.
- Secondary: dark raised surface with a visible border.
- Quiet: low-emphasis text or transparent action.
- Destructive: danger colour with a clear text label.
- Disabled: visibly unavailable and accompanied by a reason when the reason is not obvious.

### Inputs
- Persistent visible labels; placeholders are examples, not labels.
- Focus ring: 2–3 px cyan with offset.
- Preserve typed content when validation fails.
- Explain errors beside the relevant control.

### Navigation
- Keep the active section unmistakable.
- Use both colour and shape/weight to indicate selection.
- On narrow screens, convert the sidebar to a compact or collapsible navigation without hiding the current location.

## 5. Production Studio direction

The integrated studio is the working product surface. Preserve its current functional sections:
- Overview
- Story and direction
- Shot list
- Cast and assets
- Production queue
- Delivery and backup

Recommended visual priority:
1. Main task or preview.
2. Project context and continuity.
3. Editing controls.
4. Secondary metadata and status.

Do not imply that the production queue generates footage until a real provider and job lifecycle are connected. A blocked request should say what is missing and what the user can do next.

## 6. Motion Studio direction

Motion Studio should feel like a precision editing workspace:
- Preview canvas is the dominant surface.
- Timeline and keyframes are clearly separated from the preview.
- Gold may identify an active manipulation handle.
- Cyan may identify selected objects or tracks.
- Violet remains reserved for primary creation and brand emphasis.
- Motion should be deliberate and previewable; avoid decorative autoplay.

Respect reduced-motion preferences and keep controls usable without animation.

## 7. Visual asset standards

Use a consistent asset grammar across characters, environments, props, and UI illustrations.

Suggested naming pattern:

`CF_[TYPE]_[PROJECT]_[ENTITY]_[VARIANT]_v001`

Types:
- `CHR` — character
- `ENV` — environment
- `PRP` — prop
- `UI` — interface asset
- `VFX` — visual effect
- `SND` — sound reference

For continuity-sensitive assets, retain source files, approved references, version numbers, and rights/provenance notes. Never overwrite a signed-off master.

## 8. Responsive and accessibility requirements

- Desktop: multi-column workspace with a persistent navigation rail.
- Tablet: reduce secondary columns and preserve the primary task.
- Mobile: one clear task flow; controls remain reachable and previews remain usable.
- Minimum interactive target: 44 × 44 px where practical.
- Visible keyboard focus and logical tab order.
- Semantic labels and accessible names for icon-only controls.
- Text contrast target: WCAG AA (4.5:1 for normal text).
- Statuses must include text or an icon, not colour alone.
- Honour `prefers-reduced-motion`.

## 9. Engineering adoption

This document is a direction and reference, not a claim that every token or component is already implemented. The current Studio stylesheet has its own established tokens; keep functional behaviour stable while aligning shared colours, type, focus, buttons, and status treatments in small, reviewable steps.

Before changing shared UI:
1. Identify the affected view and existing selectors.
2. Keep the offline-first workflow intact.
3. Check desktop and narrow layouts.
4. Check keyboard focus, contrast, and reduced motion.
5. Run the repository's existing syntax and test workflows.
6. Do not merge or deploy automatically as part of a visual-only change.

## 10. Capability language

CINEMAFORGE currently includes browser-based production planning, Director Core/continuity planning, a procedural renderer and a Three.js preview path in the wider project. These are distinct from a trained, production-grade generative video model. Marketing and UI copy must keep that distinction explicit until a real model/provider has been trained, connected, and validated.
