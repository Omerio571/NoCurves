# No Curves

**Linear algebra. Straight to the point.**

No Curves is a local React, TypeScript, and Vite studio. It includes two lessons, a shared interactive workspace, and a Sandbox with individually saved workspaces.

## What we're building

No Curves helps students see how a linear algebra calculation changes the geometry. In the current prototype, a student can enter exact values, build an equation, move its inputs on the graph, and replay the calculation a step at a time. The same controls carry across lessons, open-ended experiments, and homework.

Version 0.1.0 focuses on testing that workflow with **Scalars & coordinates** and **Vector addition**. Professor Lambda guides lessons and opens on request for homework hints, walkthroughs, or Sandbox help. The toolbox includes additional linear algebra operations for independent exploration. The [roadmap](ROADMAP.md) tracks future development, and the [changelog](CHANGELOG.md) records what has shipped.

## Releases

The source tree includes the app, educational content, and tests. The GitHub release also offers a compiled web ZIP for static hosting. Extract the ZIP and serve the folder containing `index.html` over HTTP. For source development, follow [Run the app](#run-the-app).

## Homework

Open **Homework** for the original **Vector Addition** set. It has 10 written, five multiple-choice, and five true-or-false questions. Use the filters to browse by module, section, type, difficulty, or progress. Choose **Open Homework Sandbox** to solve the question with the shared workspace, graph, equation editor, formula library, and playback controls. The workspace starts with the givens. Type a final answer or select a workspace calculation result, then choose **Check answer**. Use **Demonstrate** for a Professor Lambda walkthrough from the original givens. **Return to My Work** restores your workspace, camera, and calculation position. **Reset Question** restores the givens and clears your calculation workspace while retaining your completion credit.

The bank runs from **Very Easy** through **Deadly**. Regular completion uses 19 questions. The optional Deadly challenge has progressive hints and separate saved credit. Finish all regular questions to earn **Completed**. Solve the challenge as well to earn **Mastered**. A custom written vector question can grade a nonzero perpendicular example against one of its given vectors.

Use **New question** to enter a prompt, givens, equations, an optional expected answer, and demonstration steps. The editor supports creating, editing, duplicating, deleting, and importing or exporting individual question files. This workflow uses labeled fields, and JSON is only the interchange format. Custom questions open in the Homework Sandbox too. The question bank, completion, final answers, and individual question workspaces are saved in your browser.

Add authored content in `src/homework/vectorAddition.ts` or in a separate section data file. The schema in `src/homework/model.ts` uses stable IDs and demonstration cues. Link a cue to a named equation to insert the engine's calculation steps. The demo also supports authored notation and highlighting by given name. Grading is in `src/homework/validation.ts` and file validation is in `src/homework/transfer.ts`.

## Run the app

Install Node.js 24, then run `npm ci` and `npm run dev`. Open the address printed by Vite. The app uses browser storage and runs without external services.

Run `npm test` for the math tests, `npm run lint` for ESLint, `npm run format:check` for Prettier, and `npm run build` for type checking and bundling. Run `npm run format` to apply formatting.

## Use the workspace

- In **Lesson**, use the tutor, shared workspace, and calculation timeline. Turn **Sound on** to start Professor Lambda's synthesized dialogue and adjust **Volume** beside it. **Open in Sandbox** copies the lesson's objects, equations, and graph view. Lesson progress is stored separately.
- In **Sandbox**, use the workspace selector to load saved work or create a new workspace. The **Objects** toolbox includes variable, identity, and zero presets. **Operations** inserts a calculation and **Formulas** inserts an editable template with notation and an explanation.
- Edit an operand by selecting a suggested name or typing it. An operand that accepts a scalar can also use an expression such as `x/2`. Define vectors and matrices in the workspace and refer to them by name. Unbound variables remain editable while the calculation waits for values.
- Use **Manual** to reveal steps at your own pace, or play, pause, navigate the timeline, and change speed. Use **Drag precision** beside the graph view controls to snap edited coordinates to integers or up to three decimal places. The preference is saved across workspaces.

### Navigate the graph

- Scroll over the graph to zoom toward the cursor. Drag empty space or middle-drag anywhere to pan. Drag a tip to edit the object.
- In 3D, right-drag or Shift-drag empty space to orbit. Drag a tip in the xy plane, or Shift-drag it to change z.
- **Fit All** frames the objects and constructions for the selected calculation. **Reset View** restores the default camera for the chosen view. With the graph focused, press **F**, **Home**, **+**, or **−**.
- The grid adapts to the camera zoom independently of drag precision. The camera stays in place as you step through calculations. Guided playback can frame out-of-view objects before you adjust the camera.

Use **Expression** in the toolbox to enter a whole expression such as `(2 + 3) × v`, `(2, 4) / 2`, or `[1, 2; 3, 4] × v`. Parentheses group scalar expressions or enclose a vector. Matrix literals use brackets, commas between columns, and semicolons between rows. Use **Dot product**, **Cross product**, or **Entrywise product** to select the meaning of vector multiplication. Vectors are columns. Use a one-row matrix for a left row vector.

For addition and subtraction, switch between **Component by component**, **Tip to tail**, and **Parallelogram**. Each method runs its own sequence. The component view decomposes the inputs, shows the arithmetic along each axis, and assembles the resultant. Use **Weighted inner product** with a symmetric positive-definite weight matrix to inspect the transformation and dot product.

Use **?** beside a formula for an explanation, worked example, and optional Professor Lambda walkthrough. The walkthrough leaves the active workspace intact. Professor Lambda sits above the workspace in lessons and above the graph in solution and formula demonstrations.

Calculations preserve exact fractions and supported radical factors. Symbolic scalar results can carry a labeled decimal estimate. Object dimensions are capped at three and powers support whole-number exponents from −100 to 100. General symbolic vector and matrix arithmetic is limited to supported common radical factors. Characteristic and spectral tools cover 2 × 2 matrices. The eigensystem tools require real rational eigenvalues, and the least-squares template requires independent columns.

## Project structure

| Change                                                | Files                                                                                                                               |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Mathematical objects and equation types               | `src/mathObjects.ts`                                                                                                                |
| Exact fractions, scalar parsing, and named references | `src/arithmetic.ts`, `src/evaluation.ts`                                                                                            |
| Algorithms and worked steps                           | `src/operations.ts`, `src/vectorOperations.ts`, `src/matrixAlgorithms.ts`, `src/matrixApplications.ts`, `src/spectralOperations.ts` |
| Operation labels and operand types                    | `src/operationDefinitions.ts`                                                                                                       |
| Formula content and object presets                    | `src/formulas.ts`, `src/objectPresets.ts`                                                                                           |
| Lessons, dialogue, exercises, and accepted answers    | `src/lessons.ts`                                                                                                                    |
| Graph rendering and math-specific overlays            | `src/Graph.tsx`, `src/graphScene.ts`                                                                                                |
| Animation and playback                                | `src/animationClock.ts`, `src/graphMotion.ts`, `src/rotationMotion.ts`, `src/usePlayback.ts`                                        |
| Tutor portrait, dialogue, and synthesis               | `src/Tutor.tsx`, `src/tutorSound.ts`                                                                                                |
| Workspace persistence and UI                          | `src/storage.ts`, `src/useWorkspace.ts`, `src/WorkspacePanel.tsx`, `src/Toolbox.tsx`, `src/CalculationPanel.tsx`, `src/main.tsx`    |

Formula explanation examples live in `src/formulaExplanations.ts`. Vector construction steps and overlays live in `src/vectorConstruction.ts` and `src/componentScene.ts`. Difficulty tiers and section progress live in `src/homework/difficulty.ts` and `src/homework/completion.ts`.

### Add an operation

Add its ID to the `Operation` type and describe its accepted operand types in `operationDefinitions.ts`. Implement the calculation and step descriptions in the matching math module and route it through `calculate`. Add tests for an exact result and invalid inputs. If the result has an illustrative geometric construction, add it to `graphScene.ts`.

### Add a formula

Add an entry to `formulas.ts` with a stable ID, a topic, notation, an explanation, and an implemented operation. Set narrower operand types when the formula uses only a subset of the operation's domain. The toolbox and worksheet render the entry from this data.

### Add a lesson

Add an entry to `lessons.ts` with a new stable ID, starter objects and equations, dialogue for each stage, a practice question, a hint, and accepted components. Keep existing IDs so saved progress can be matched when the curriculum changes. Equivalent rational expressions are accepted automatically.

### Tune the experience

- `src/config/animation.ts` sets animation durations, easing, playback speed choices, and the interval between steps.
- `src/config/audio.ts` sets dialogue timing, notes, gain, pitch, filtering, and default volume.
- `src/config/graph.ts` sets graph colors, dimensions, vectors, arrowheads, and camera and zoom settings.
- `src/config/dragPrecision.ts` sets drag precision options and defaults. `src/coordinateSnap.ts` applies snapping only to graphical edits.
- `src/config/theme.css` contains shared interface colors, fonts, and spacing. Component layout lives in `src/style.css`.
- `src/config/math.ts` sets input length and approximate display precision. Exact arithmetic lives in `src/arithmetic.ts`.

See [ROADMAP.md](ROADMAP.md) for curriculum and mathematical scope.
