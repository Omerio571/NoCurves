export function formulaLines(formula: string): string[] {
  return formula.split('\n').flatMap((line) => {
    if (line.length <= 36) return [line]
    const parts: string[] = []
    let depth = 0
    let start = 0
    for (let i = 0; i < line.length; i++) {
      const character = line[i]
      if ('([{'.includes(character)) depth++
      if (')]}'.includes(character)) depth--
      // Keep grouped operands together. Equality signs at the top level
      // can start a new line without changing the mathematical order.
      if (depth === 0 && character === '=' && line[i - 1] === ' ' && line[i + 1] === ' ') {
        parts.push(line.slice(start, i).trim())
        start = i
      }
    }
    if (parts.length < 2) return [line]
    // An assignment and its first expression belong together.
    if (parts[0].length <= 14) parts.splice(0, 2, parts[0] + ' ' + parts[1])
    return [...parts, line.slice(start).trim()]
  })
}
