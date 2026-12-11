# No Curves AI module creation instructions

Give this kit to your AI along with the lecture notes, lesson materials, homework, and solutions for the module. The schema, format reference, and working example in the kit describe the output.

## What the AI should return

Return one valid No Curves version 1 JSON module containing all lessons and their homework. Use a separate section for each lesson, such as vector addition, subtraction, or dot product. Attach the matching homework to that section. Return the complete module as a file named using the module ID, such as `linear-maps.module.json`. If you cannot attach a file, return only the JSON. Use the provided course material as the source of truth and ask about ambiguities that would change the mathematics.

## Lesson criteria

- Organize the material into named sections. Give each section a lesson with four concise Professor Lambda messages in Explain, Demonstrate, Experiment, Practice order.
- Include an executable workspace, one to three visual examples at difficulties 2–4, and a practice prompt with an expected answer. Use a public HTTPS companion video only if you can verify its title, publisher, and runtime.
- Use stable lowercase, hyphenated IDs across revisions. The lesson ID must match the enclosing section ID. Use new question IDs when creating distinct questions.

## Homework question ranges per lesson

| Question type                                 | Questions per lesson |
| --------------------------------------------- | -------------------: |
| Written (short answer, long answer, or a mix) |                 3–10 |
| Multiple choice                               |                  2–5 |
| True or false                                 |                  2–5 |

Each complete lesson therefore has 7–20 questions. You may include one optional **Deadly** challenge per lesson within those ranges. It does not count toward regular completion. Keep all lessons and homework in one module file, with at most **200 questions total across the module**, including Deadly challenges. Use short written answers for direct calculations and longer written questions when interpretation or reasoning matters. For a partial update explicitly requested as lesson-only or homework-only, return only the requested content and include the existing module and section IDs.

For a long-answer question, include the reasoning in the worked solution and provide a final mathematical response the app can grade. Give every question its own givens, a clear prompt, an optional hint, valid grading data, and a worked solution using declarative cues. Increase difficulty through reasoning. For numerical written solutions, specify the final verified equation under `solutionResult`. If the source materials provide fewer questions of a type than the minimum, add mathematically verified questions aligned with the same concepts. Ask for more material if the topics or expected difficulty cannot be inferred.

## Final checks

- Use only supported operation and formula IDs. Store mathematical values as strings to retain exact fractions. Use dimensions supported by the app.
- Verify every calculation, expected answer, correct option, and solution cue. Explain why incorrect choices fail when appropriate.
- Never include scripts or executable code in the module. Use plain text for explanations and the documented declarative animation fields.
- Validate the final JSON against the included schema before returning it.
