# Moncurves

**Linear algebra. Straight to the point.**

Moncurves is the workspace edition of No Curves. Create scalars, vectors, and matrices, build equations, and see exact calculations on a 1D, 2D, or 3D graph. Workspaces can be saved, renamed, and grouped into categories. The app runs locally in the browser.

**Current release · 0.3.0**. Download the static web build or source from [GitHub Releases](https://github.com/Omerio571/NoCurves/releases/tag/v0.3.0). Extract the web ZIP and serve its contents over HTTP.

## Use Full Sandbox

- Open a saved workspace or create a new one. Add an operation from the Toolbox and use the Steps panel to inspect the rule, substitutions, and exact result.
- Add objects from their groups in the Workspace. The duplicate icon makes an editable copy and gives it the next available letter.
- Drag vector tips to edit coordinates. Use **Fit** to frame the graph, the maximize icon to focus on the visualization, and the arrow keys to move between calculation steps.
- Use the **?** beside an operation to open its interactive formula explanation. Professor Lambda explains the worked example there. **Return to My Work** restores your workspace and playback position.
- Theme, text size, and drag precision are saved locally. On the same browser and origin, the first launch copies existing No Curves Sandbox workspaces and preferences into this edition's separate storage. Each edition saves changes independently after that.

## Experiment with equations and symbols

Choose **+ Variable** in Workspace, or **Variable** under **Toolbox → Objects**. Leave the value blank for a general variable, or enter a value to define it.

Open the square **Symbols** keypad in the bottom-right corner after selecting any math input. Select part of an expression before clicking **√**, **|x|**, or **‖v‖** to wrap it. If nothing is selected, the cursor lands inside the new symbol. To check an equation, add named scalar inputs and type both sides, for example `2x_1−√(3)x_2+4x_3=7`. A zero difference means the inputs satisfy it. Use **×** between two named variables, such as `x_2×x_3`, so they read as separate names. Sine uses radians.

| Worksheet questions | How to experiment                                                                                                                                                                                                                |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1–4                 | Edit input scalars for expression tests. Enter augmented systems as matrices and use RREF or rank and nullity to inspect pivots, contradictions, and free variables.                                                             |
| 5–14                | Use `ABᵀ` with a multiply symbol between named matrices, `A⁻¹`, `det(...)`, or `tr(...)`. Build the column-replacement matrix by hand for Cramer’s rule. For junction currents, check an equality with a named scalar.           |
| 15–25               | Use Angle, Cross product, projection, dot product, and RREF. Enter points and polynomial coefficients as vectors. Vary a named parameter in a tuple to sample a line or transformation.                                          |
| 26–33               | Enter the Wronskian matrix with derivative rows supplied by hand. Compare inputs, outputs, sums, and scaled values to test transformation and vector-space properties. Use matrix multiplication for transformation composition. |
| 34–41               | Use Eigenvalues and Eigenvectors for supported matrices. Check a candidate with `A×v = 3v`, multiply a transition matrix by a state vector, or use RREF on the steady-state equations with the probability-sum constraint.       |
| 42–50               | Use Weighted inner product, Gram–Schmidt, projection, and Least squares. Use coefficient vectors for polynomial inner products and `tr(Vᵀ×U)` for the matrix inner product.                                                      |

The workspace evaluates concrete inputs. Classification, proofs, symbolic differentiation, and automatic solving for unknowns are manual. Matrices can have up to three rows and columns. For worksheet questions involving larger shapes, work out dimensions and free-variable counts by hand. Above 2 × 2, the spectral tools support triangular matrices.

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
