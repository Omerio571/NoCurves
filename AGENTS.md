# NoCurves repository guidance

- Use descriptive names and explicit TypeScript types at module boundaries. Keep functions focused, avoid duplicated logic, and explain the reasoning behind non-obvious math or implementation decisions.
- Keep mathematical types, arithmetic, evaluation, operation definitions, and algorithms separate from React and SVG rendering. Preserve exact results. Convert to floating point for visualization and explicitly labeled approximations.
- Keep application infrastructure independent of linear algebra where useful. Frame timing, playback, dialogue, audio, and workspace persistence should avoid depending on specific formulas. Extract reusable pieces from working code without adding a cross-subject framework.
- Put lesson content in `src/lessons.ts` and formula templates in `src/formulas.ts`. Use stable IDs for saved content. Expose an executable template only after the corresponding operation works.
- Keep homework banks, answer validation, import validation, editor controls, and demonstration orchestration separate. Homework demonstrations should reuse the calculation engine and playback controls. Grading must leave the current question in place and keep solution demonstrations opt-in.
- Put editable motion, audio, graph, theme, and math settings in `src/config/`. Keep the same workspace, graph, and calculation controls in Lesson and Sandbox.
- Store browser data through `src/storage.ts`. When changing persisted data, read existing saves and preserve workspace and lesson progress.
- Use Prettier and ESLint. Run `npm test`, `npm run lint`, `npm run format:check`, and `npm run build`. Add targeted mathematical tests for new operations and supported domains.
- Prefer small changes to the existing system. Add dependencies only when they serve a concrete need.

- Keep mathematical step data synchronized with the graph. Test each construction with negative and zero components and backward navigation. Keep worked formula examples in `src/formulaExplanations.ts` and run them independently of the active workspace.
- Keep official difficulty distributions in `src/homework/difficulty.ts`. Each complete section has 19 regular questions and one optional Deadly question. Store Deadly credit independently of regular completion.
