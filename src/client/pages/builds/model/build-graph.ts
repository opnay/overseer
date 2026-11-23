import type { BuildStep } from "@contracts/builds.ts";

export interface BuildGraphRow {
  step: BuildStep;
  lane: number;
  lines: Array<{ from: number; to: number; stage?: string }>;
  hiddenInputs: number;
}

export function buildStage(name: string): string | undefined {
  // BuildKit labels a stage as [name 1/3] or [linux/arm64 name 1/3].
  const label = /^\[([^\]]+)\]/.exec(name)?.[1];
  if (!label || !/\s\d+\/\d+$/.test(label)) return undefined;
  return label
    .replace(/\s+\d+\/\d+$/, "")
    .split(/\s+/)
    .at(-1);
}

/** Stable dependency order. Incomplete or cyclic records remain readable, without invented edges. */
export function buildGraph(
  steps: BuildStep[],
  visibleIds = new Set(steps.map((step) => step.id)),
  reverse = false,
) {
  const byId = new Map(steps.map((step) => [step.id, step]));
  const children = new Map<string, string[]>();
  const remaining = new Map<string, number>();
  for (const step of steps) {
    const inputs = [...new Set(step.inputs ?? [])].filter((id) => byId.has(id));
    remaining.set(step.id, inputs.length);
    for (const id of inputs) children.set(id, [...(children.get(id) ?? []), step.id]);
  }
  const queue = steps.filter((step) => remaining.get(step.id) === 0);
  const ordered: BuildStep[] = [];
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const step = queue[cursor]!;
    ordered.push(step);
    for (const child of children.get(step.id) ?? []) {
      const count = remaining.get(child)! - 1;
      remaining.set(child, count);
      if (count === 0) queue.push(byId.get(child)!);
    }
  }
  const resolved = new Set(ordered.map((step) => step.id));
  ordered.push(...steps.filter((step) => !resolved.has(step.id)));
  const visible = ordered.filter((step) => visibleIds.has(step.id));
  const positions = new Map(visible.map((step, index) => [step.id, index]));
  const edges: Array<{ source: number; target: number }> = [];
  const hidden = visible.map(() => 0);
  visible.forEach((step, target) => {
    for (const id of new Set(step.inputs ?? [])) {
      const source = positions.get(id);
      if (source === undefined || source >= target || !resolved.has(step.id)) hidden[target]!++;
      else edges.push({ source, target });
    }
  });
  const lastChild = visible.map((_, index) =>
    Math.max(index, ...edges.filter((edge) => edge.source === index).map((edge) => edge.target)),
  );
  const active = new Map<number, number>();
  const lanes: number[] = [];
  let laneCount = 1;
  visible.forEach((_, index) => {
    const parents = edges.filter((edge) => edge.target === index).map((edge) => edge.source);
    for (const [lane, owner] of active) if (lastChild[owner]! <= index) active.delete(lane);
    let lane = parents.map((parent) => lanes[parent]!).find((candidate) => !active.has(candidate));
    if (lane === undefined) {
      lane = 0;
      while (active.has(lane)) lane++;
    }
    lanes.push(lane);
    if (lastChild[index]! > index) active.set(lane, index);
    laneCount = Math.max(laneCount, lane + 1);
  });
  const rows: BuildGraphRow[] = visible.map((step, index) => ({
    step,
    lane: lanes[index]!,
    hiddenInputs: hidden[index]!,
    lines: edges
      .filter((edge) => edge.source <= index && edge.target > index)
      .map((edge) => ({
        stage: buildStage(visible[edge.source]!.name),
        from: lanes[edge.source]!,
        to: edge.target === index + 1 ? lanes[edge.target]! : lanes[edge.source]!,
      })),
  }));
  if (reverse) {
    // Each row draws the span below its node. In reverse it inherits the span above it.
    const reversed = rows
      .map((row, index) => ({
        ...row,
        lines: (rows[index - 1]?.lines ?? []).map(({ from, to, stage }) => ({
          from: to,
          to: from,
          stage,
        })),
      }))
      .reverse();
    return { rows: reversed, laneCount };
  }
  return { rows, laneCount };
}

/** Follow each direction from the selected stage; do not pull siblings in through shared ancestors. */
export function connectedStageSteps(steps: BuildStep[], stage: string): Set<string> {
  const parents = new Map(steps.map((step) => [step.id, step.inputs ?? []]));
  const children = new Map<string, string[]>();
  for (const step of steps) {
    for (const input of step.inputs ?? [])
      children.set(input, [...(children.get(input) ?? []), step.id]);
  }
  const seeds = steps.filter((step) => buildStage(step.name) === stage).map((step) => step.id);
  const connected = new Set(seeds);
  for (const direction of [parents, children]) {
    const visited = new Set(seeds);
    const queue = [...seeds];
    for (let cursor = 0; cursor < queue.length; cursor++) {
      for (const id of direction.get(queue[cursor]!) ?? []) {
        if (visited.has(id)) continue;
        visited.add(id);
        connected.add(id);
        queue.push(id);
      }
    }
  }
  return connected;
}
