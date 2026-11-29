export interface MapLabel {
  id: string
  x: number
  y: number
  visible: boolean
  anchorX?: number
  anchorY?: number
}

export function compactLabelRows(width: number, labelWidth: number, count = 6) {
  const columns = Math.max(1, Math.floor((width - 16) / (labelWidth + 8)))
  return Math.max(2, Math.ceil(count / columns))
}

/** Stagger neighboring callouts into measured rows, preserving their left-to-right order. */
export function arrangeCompactLabels<T extends MapLabel>(labels: T[], width: number, left: number, labelWidth: number, labelHeight: number): T[] {
  const visible = labels.filter(label => label.visible)
  if (!visible.length) return labels
  const rows = compactLabelRows(width, labelWidth, labels.length)
  const top = Math.max(...visible.map(label => label.y)) + 4
  const result = labels.map(label => ({ ...label, anchorX: label.x, anchorY: label.y }))
  for (let row = 0; row < rows; row++) {
    const indices = result.map((_, index) => index).filter(index => index % rows === row && result[index].visible)
      .sort((a, b) => result[a].x - result[b].x)
    let edge = left + 8
    for (const index of indices) {
      const label = result[index]
      label.x = Math.max(label.x, edge + labelWidth / 2)
      label.y = top + row * (labelHeight + 6)
      edge = label.x + labelWidth / 2 + 8
    }
    edge = left + width - 8
    for (let i = indices.length - 1; i >= 0; i--) {
      const label = result[indices[i]]
      label.x = Math.min(label.x, edge - labelWidth / 2)
      edge = label.x - labelWidth / 2 - 8
    }
  }
  return result
}
