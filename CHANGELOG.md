# Changelog

## Unreleased

## 0.3.0 · Moncurves

- Renamed the standalone Full Sandbox edition to Moncurves and grouped objects into scalars, vectors, matrices, and variables.
- Added object duplication with automatic names that skip letters already in use.
- Added a floating math keypad, symbolic variables, and expression support for equalities, radicals, powers, transpose, and common functions.
- Formatted substituted operands as bracketed vectors and matrices, including row vectors for transposed operands.
- Grouped calculation inputs by type and kept matrix editing and calculations within three rows and columns.

## Earlier development

- Added the Full Sandbox edition with saved workspaces and interactive formula explanations. Professor Lambda appears in formula explanations.

- Professor Lambda can read questions and walkthroughs aloud with a local English voice, including while minimized. The minimized portrait is 25% smaller.
- Saved the tutor’s minimized or expanded state across pages and sessions, and animated his mouth while speaking.
- Added graph cues for weighted inner products, row-by-column multiplication, and intermediate matrix steps.

- Added confirmation before opening an explanation, kept **Return to My Work** visible, and simplified the toolbox to Objects and Operations.

- Professor Lambda reuses the browser’s audio session when you switch pages and unlocks sound on the first allowed interaction after a reload.

- Replaced the formula pop-up with a full-page, editable workspace for each formula and operation. The return action restores the original session.

- Added a separate Visual Demonstrations area with animated basis changes, matrix composition, and signed determinant area.
- Expanded shear, rotation, scaling, and reflection demonstrations with selectable steps and distinct solid and dashed grids.
- Added projection, eigenvector, and change-of-basis demonstrations with a right-angle marker, preserved direction, and alternate coordinates at a fixed endpoint.
- Added a Matrix Playground for editing a 2 × 2 matrix and dragging a vector while its image, the grid, and the determinant update.

## 0.2.0 · Custom modules and visual calculations

### Added

- Matrices appear as column vectors with parallelogram, plane, or box outlines. Playback shows matrix results and row-reduction intermediates, angle arcs, and the segment between endpoints in distance calculations.
- Automated graph coverage for representative examples of every toolbox operation and formula.

- Added expandable equation derivations and synchronized graph playback for a single result, its dependencies, or all equations.

- Added module overview videos and support for multiple detailed video attachments per lesson.

- Module pages now show lesson cards and accept one or more new lessons, including additions to built-in modules.

- Set a 200-question cap across each module and updated the AI kit to target 3–10 written, 2–5 multiple-choice, and 2–5 true-or-false questions per lesson.

- Added a Custom Modules page with a module builder, JSON import, and a downloadable AI authoring kit.

- Added versioned JSON module import, export, partial updates, validation previews, and local progress preservation.

- Added a prominent lesson video card, an in-place equation operation picker, and drag reordering for workspace objects and equations.

- Added two short visual examples and an optional public companion video to each lesson. Expanded solution reasoning for selected Vector Addition homework questions.

- Added editable workspace organization through locally saved Sandbox categories.

- Added rename and confirmed deletion to saved Sandbox workspace cards.

- Added a Sandbox workspace picker and unified the app around a warm graph-paper palette with shared styles for cards and controls.

- Added large menu and module tiles and a numbered homework level map ordered by difficulty.
- Moved lesson navigation into Professor Lambda’s window and made the smaller minimized portrait draggable.

- Added a resize handle and saved dimensions for Professor Lambda. The minimized portrait scales with the viewport.
- Added a main menu, module cards, section pages, and module-scoped homework navigation with independent lesson, completion, and mastery progress.

### Changed

- Widened the workspace, slimmed down the toolbox, and increased spacing and formula sizes in expanded derivations. Studio margins scale with the browser viewport, and the graph and workspace stack on small screens.

## 0.1.0 · First public prototype

### Floating Professor Lambda

- Drag the tutor by its handle or move it with the arrow keys. The window stays on screen while you scroll and remembers its position in the browser.
- Minimize the tutor to his portrait and restore him without restarting the current line.
- Lessons open the tutor automatically. Homework opens him for hints and walkthroughs. Sandbox opens him on request.

### Homework Sandbox

- Solve homework in the shared equation editor, visualization, toolbox, and timeline. Questions preload editable copies of the givens.
- Type a final answer or submit a calculation result. Each question saves its own workspace and answer.
- Watch a walkthrough from the original givens, then return to your objects, equations, camera, and calculation step. Resetting a question preserves completion credit.

### Earlier prototype milestones

These milestones were developed before versioned releases began.

1. Built the shared Lesson and Sandbox workspace, with exact arithmetic, editable values, and reusable formula examples.
2. Added the Vector Addition homework bank, custom questions, answer validation, and the optional Deadly challenge.
3. Added faded instructional references, configurable drag snapping, adaptive grids, and camera navigation across 1D, 2D, and 3D.
4. Integrated independent homework solving and guided walkthroughs into the shared workspace.
