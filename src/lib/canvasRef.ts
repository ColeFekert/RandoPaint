// A tiny module-level handle to the single drawing canvas, so UI far from
// the Canvas component (e.g. the toolbar's Export button) can reach the raw
// element without threading refs through props or context.
export const canvasElementRef: { current: HTMLCanvasElement | null } = { current: null }
