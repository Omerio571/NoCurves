# No Curves Full Sandbox

**Linear algebra. Straight to the point.**

Full Sandbox is the workspace edition of No Curves. Create scalars, vectors, and matrices, build equations, and see exact calculations on a 1D, 2D, or 3D graph. Workspaces can be saved, renamed, and grouped into categories. The app runs locally in the browser.

## Use Full Sandbox

- Open a saved workspace or create a new one. Add an operation from the Toolbox and use the Steps panel to inspect the rule, substitutions, and exact result.
- Drag vector tips to edit coordinates. Use **Fit** to frame the graph, the maximize icon to focus on the visualization, and the arrow keys to move between calculation steps.
- Use the **?** beside an operation to open its interactive formula explanation. Professor Lambda explains the worked example there. **Return to My Work** restores your workspace and playback position.
- Theme, text size, and drag precision are saved locally. On the same browser and origin, the first launch copies existing No Curves Sandbox workspaces and preferences into this edition's separate storage. Each edition saves changes independently after that.

## Run the app

Install Node.js 24, then run:

```sh
npm ci
npm run dev
```

Open the address printed by Vite. Use `npm run build` for the static site in `dist/`.

## Change the studio

- Start in [MathStudio](src/MathStudio.tsx) for the workspace, graph, and playback layout, or [storage](src/storage.ts) for local saves.
- Add an operation in [operation definitions](src/operationDefinitions.ts), implement its exact arithmetic in [operations](src/operations.ts) or the relevant math module, and supply a symbolic rule in [operation rules](src/operationRules.ts).
- Add formula notation in [formulas](src/formulas.ts) and a worked example in [formula explanations](src/formulaExplanations.ts). The operation and example audits exercise both entry points.
- Edit [theme](src/config/theme.css), [graph](src/config/graph.ts), [animation](src/config/animation.ts), and [audio](src/config/audio.ts) settings in their respective configuration files.
- Run `npm test`, `npm run lint`, `npm run format:check`, and `npm run build` before publishing changes.

See the [changelog](CHANGELOG.md) for version history. The [main branch](https://github.com/Omerio571/NoCurves/tree/main) contains the curriculum edition and its module authoring documentation.
