# No Curves module format

Version 1 is a UTF-8 JSON object, or an array of 1–25 such objects. See [the JSON schema](module.schema.json), [a complete example](example-module.json), and [the creation prompt](MODULE_CREATION_PROMPT.md).

## Import and update

Open **Modules → Custom Modules → Import JSON**. Choose or drop JSON files, review the preview, and confirm. A batch with errors must be corrected before it can be installed. The picker accepts up to 25 files and 5 MB per selection, with a limit of 1 MB per file. One file can contain every lesson and its homework, with one section per lesson. Each module may have up to 50 sections and **200 questions total across all sections**. The same cap applies after a partial update. The app stores content and student work in the browser.

Use lowercase stable IDs starting with a letter and containing only letters, digits, and hyphens. Use unique section IDs and question IDs across installed modules. The lesson ID must equal its section ID. Built-in lesson and question IDs are reserved. To add content to a built-in module, open it and choose **Add lessons → Import JSON**. This accepts a single lesson object, a section containing a lesson and homework, an array of lessons or sections, or a module file. Imported content is added to the selected module. Use fresh IDs for new lessons and questions. An export includes built-in content and any added lessons. To adapt the entire export into a separate custom module, assign fresh module, section, lesson, and question IDs.

Reimport an imported module with the same ID to update it. You can send a full module, a section with only a lesson, or a section with only a homework array. Include module metadata in every file. Omitted sections and omitted lesson or homework fields stay installed. A supplied homework array replaces that section's question set. The app keeps saved lesson work when its starting workspace matches and keeps completion when the practice prompt and answer match. Homework work and credit are retained while the prompt, givens, answer rules, and Deadly status match. Removing an imported module removes its content and associated progress. Export includes content only.

## Modules and lessons

| Field                                     | Meaning                                                                                                                                                                                                                                                                            |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `version`                                 | Integer `1`.                                                                                                                                                                                                                                                                       |
| `id`, `title`, `description`, `symbol`    | Module ID and display metadata. Use plain text for the symbol.                                                                                                                                                                                                                     |
| `sections`                                | One or more objects with `id`, `title`, and at least `lesson` or `homework`.                                                                                                                                                                                                       |
| Lesson `id`, `number`, `title`, `summary` | Stable section/lesson ID and display text. Keep `number` a string such as `"01"`.                                                                                                                                                                                                  |
| `objects`, `equations`                    | Initial values in the shared mathematical workspace. References resolve by name.                                                                                                                                                                                                   |
| `dialogue`                                | Exactly four strings in Explain, Demonstrate, Experiment, and Practice order.                                                                                                                                                                                                      |
| `examples`                                | Up to three objects with `title`, `intro`, and integer `difficulty` 2, 3 or 4. Optional `values` maps existing scalar/vector or single-column matrix names to replacement string cells of the same length. Optional `construction` selects the vector playback construction below. |
| `question`, `hint`, `retry`, `answer`     | A practice prompt, hint, feedback on a retry, and one to three numerical strings. One entry is a scalar and multiple entries are vector coordinates.                                                                                                                               |
| `video`                                   | Optional external companion with `title`, `publisher`, `duration` in m:ss, and an HTTPS `url`.                                                                                                                                                                                     |

## Mathematical workspace

An object has `id`, `name`, `kind` (`scalar`, `vector`, `matrix`), and `cells`, a rectangular array of string rows. Scalars use 1×1, vectors use 1–3 rows and one column, and matrices use up to 3×3. The optional `preset` is `identity` or `variable`. A workspace may contain up to 80 objects and 80 equations. Use unique mathematical names and object IDs within a workspace.

An equation has `name`, `op`, and `a` and `b` strings. Set unused `b` to `""`. Use `c` for the metric in `weightedDot`. Operands can be names or compatible expressions. Examples include `1/3`, `sqrt(2)`, `(2 + 3) * v`, `(1, 2)`, and `[[1, 0], [0, 1]]`. The engine also validates shapes, dimensions, supported number domains, zero divisors, and other operation constraints. In particular, choose dot, cross, or entrywise product to multiply two vectors.

| Operation ID     | Operation                       | Operand types in order                                  |
| ---------------- | ------------------------------- | ------------------------------------------------------- |
| `weightedDot`    | Weighted inner product          | vector · vector · matrix                                |
| `expression`     | Expression                      | scalar or vector or matrix                              |
| `add`            | Add                             | scalar or vector or matrix · scalar or vector or matrix |
| `subtract`       | Subtract                        | scalar or vector or matrix · scalar or vector or matrix |
| `scale`          | Scale                           | scalar · scalar or vector or matrix                     |
| `multiply`       | Multiply                        | scalar or vector or matrix · scalar or vector or matrix |
| `divide`         | Divide by a scalar              | scalar or vector or matrix · scalar                     |
| `power`          | Power                           | scalar or matrix · scalar                               |
| `squareRoot`     | Square root                     | scalar                                                  |
| `hadamard`       | Entrywise product               | vector or matrix · vector or matrix                     |
| `dot`            | Dot product                     | vector · vector                                         |
| `project`        | Projection                      | vector · vector                                         |
| `cross`          | Cross product                   | vector · vector                                         |
| `magnitude`      | Magnitude                       | vector                                                  |
| `normalize`      | Normalization                   | vector                                                  |
| `distance`       | Distance                        | vector · vector                                         |
| `angle`          | Angle                           | vector · vector                                         |
| `transpose`      | Transpose                       | matrix                                                  |
| `determinant`    | Determinant                     | matrix                                                  |
| `ref`            | Row echelon form (REF)          | matrix                                                  |
| `rref`           | Reduced row echelon form (RREF) | matrix                                                  |
| `inverse`        | Inverse                         | matrix                                                  |
| `rankNullity`    | Rank and nullity                | matrix                                                  |
| `changeBasis`    | Change of basis                 | matrix · vector                                         |
| `gramSchmidt`    | Gram–Schmidt                    | matrix                                                  |
| `leastSquares`   | Least squares                   | matrix · vector                                         |
| `characteristic` | Characteristic equation         | matrix                                                  |
| `eigenvalues`    | Eigenvalues                     | matrix                                                  |
| `eigenvectors`   | Eigenvectors                    | matrix                                                  |
| `diagonalize`    | Diagonalize                     | matrix                                                  |

An optional `formulaId` attaches an existing formula template and its operand restrictions. Pair it with the matching operation.

| Formula ID       | Operation ID     |
| ---------------- | ---------------- |
| `weighted`       | `weightedDot`    |
| `addition`       | `add`            |
| `subtraction`    | `subtract`       |
| `norm`           | `magnitude`      |
| `distance`       | `distance`       |
| `angle`          | `angle`          |
| `inner`          | `dot`            |
| `projection`     | `project`        |
| `transform`      | `multiply`       |
| `composition`    | `multiply`       |
| `rank`           | `rankNullity`    |
| `basis`          | `changeBasis`    |
| `characteristic` | `characteristic` |
| `eigenvector`    | `eigenvectors`   |
| `diagonal`       | `diagonalize`    |
| `gram`           | `gramSchmidt`    |
| `leastSquares`   | `leastSquares`   |

## Homework and verification

For a complete lesson, the authoring kit requests 3–10 written, 2–5 multiple choice, and 2–5 true-or-false questions. The preview flags sections outside these ranges so small examples and partial imports can still be installed. Written questions may be short or long and use a mathematically gradable final answer.

Each question has `id`, `difficulty`, `type`, `prompt`, `hint`, `givens`, `equations`, `format`, and `steps`. The app sets the legacy `module` and `section` display fields from the enclosing records. `progressiveHints` is an optional array of hints shown in order.

Difficulties are `Very Easy`, `Easy`, `Medium`, `Hard`, `Very Hard`, and `Deadly`. An imported section may have at most one optional Deadly question. It is excluded from the regular completion denominator.

- **Written** accepts `expected: { "cells": [...] }` in the selected format. `Number or expression` uses one cell, `Vector` uses one column, and `Matrix` uses rectangular rows. `Unordered set` uses one row with up to 30 values. `Eigenvector` uses representative vectors as columns, accepting a nonzero answer in their span. `Basis` uses basis vectors as columns and accepts an independent basis for the same span. Equivalent answers are accepted. Use `"approximate": true` when the stated target is approximate.
- **Written with orthogonality rule** uses `"format": "Vector"` and `"orthogonalTo"` naming a nonzero rational given vector of dimension 2 or 3. The submitted vector must be nonzero, of matching dimension, and perpendicular to it.
- **Multiple choice** uses `choices`, an array of `{ "text": "...", "explanation": "..." }`, and zero-based integer `correct`. Use `"Number or expression"` as its format.
- **True or false** uses `correct: 0` for true and `correct: 1` for false. Use `"Number or expression"` as its format.

The preview validates structure and runs the engine on imported workspaces. For written homework, optionally specify `solutionResult` to name an equation whose result must pass the grading rule. Without it, a matching final equation can verify the answer. Unmatched answers and authored claims about practice prompts or answer choices need human review. A structural pass does not prove that the prose describes the intended mathematics.

## Demonstration and animation commands

`steps` contains ordered declarative cues. Provide a written explanation or one or more solution equations for each question. Captions and displayed notation are plain text. The app never runs JavaScript from a module file.

| Cue field      | Behavior                                                                                                                         |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `text`         | Professor Lambda caption. May be empty when an equation is present.                                                              |
| `formula`      | Optional displayed notation. This caption is separate from executable equation operands.                                         |
| `equation`     | Name of a solution equation. The engine expands its calculation into playback steps.                                             |
| `highlight`    | Existing given or equation names associated with the cue.                                                                        |
| `construction` | Optional `components`, `triangle`, or `parallelogram` override for the cue's vector addition or subtraction.                     |
| `holdMs`       | Optional integer from 250–30000 for automatic playback duration per generated step at 1× speed. Manual scrubbing is independent. |

The shared graph infers 1D, 2D, or 3D from data. It draws vectors and scalar positions, and can show basis/area transformations, vector construction arrows, and reference overlays from the selected equation. The app's existing animation and graph controls supply camera navigation, fit, reset, play, pause, and stepping. Module files can choose constructions and pacing through the fields above.
