import { describe, expect, it } from "vitest";
import {
  buildGraph,
  buildStage,
  connectedStageSteps,
} from "../src/client/pages/builds/model/build-graph.ts";
import type { BuildStep } from "../src/shared/builds.ts";
const step = (id: string, inputs: string[] = []): BuildStep => ({
  id,
  name: id,
  inputs,
  cached: false,
  status: "succeeded",
  log: "",
  logTruncated: false,
});
describe("build dependency graph", () => {
  it("extracts stage labels without treating internal work or platform as a stage", () => {
    expect(buildStage("[frontend 2/12] RUN build")).toBe("frontend");
    expect(buildStage("[linux/arm64 backend 2/7] COPY . .")).toBe("backend");
    expect(buildStage("[internal] load context")).toBeUndefined();
  });
  it("keeps the source stage color across a merge", () => {
    const a = { ...step("a"), name: "[frontend 1/1] RUN build" };
    const b = { ...step("b", ["a"]), name: "[release 1/1] COPY --from=frontend" };
    expect(buildGraph([a, b]).rows[0]!.lines[0]!.stage).toBe("frontend");
  });
  it("orders dependencies before their consumers and separates fork lanes until a join", () => {
    const graph = buildGraph([
      step("join", ["left", "right"]),
      step("left", ["root"]),
      step("root"),
      step("right", ["root"]),
    ]);
    expect(graph.rows.map((row) => row.step.id)).toEqual(["root", "left", "right", "join"]);
    expect(graph.rows[1]!.lane).not.toBe(graph.rows[2]!.lane);
    expect(graph.rows[2]!.lines).toHaveLength(2);
    expect(new Set(graph.rows[2]!.lines.map((line) => line.to))).toEqual(
      new Set([graph.rows[3]!.lane]),
    );
  });
  it("reverses colored merge segments and leaves the final node without trailing lines", () => {
    const steps = [
      { ...step("a"), name: "[front 1/1] RUN build" },
      { ...step("b"), name: "[back 1/1] RUN build" },
      step("join", ["a", "b"]),
    ];
    const { rows } = buildGraph(steps, undefined, true);
    const [join, back, front] = rows;
    expect(rows.map((row) => row.step.id)).toEqual(["join", "b", "a"]);
    expect(join!.lines).toEqual([
      { from: join!.lane, to: front!.lane, stage: "front" },
      { from: join!.lane, to: back!.lane, stage: "back" },
    ]);
    expect(front!.lines).toEqual([]);
  });
  it("does not invent a direct connection across a filtered dependency", () => {
    const graph = buildGraph([step("a"), step("b", ["a"]), step("c", ["b"])], new Set(["a", "c"]));
    expect(graph.rows.every((row) => row.lines.length === 0)).toBe(true);
    expect(graph.rows[1]!.hiddenInputs).toBe(1);
  });
  it("keeps cyclic and missing dependencies readable without backward edges", () => {
    const graph = buildGraph([step("a", ["b"]), step("b", ["a"]), step("c", ["missing"])]);
    expect(graph.rows).toHaveLength(3);
    expect(graph.rows.every((row) => row.lines.length === 0)).toBe(true);
    expect(graph.rows.every((row) => row.hiddenInputs === 1)).toBe(true);
  });
  it("reuses a lane for a linear chain", () => {
    expect(buildGraph([step("a"), step("b", ["a"]), step("c", ["b"])]).laneCount).toBe(1);
  });
});

it("stage selection follows ancestors and descendants without unrelated sibling branches", () => {
  const steps = [
    step("root"),
    { ...step("front", ["root"]), name: "[frontend 1/1] RUN build" },
    { ...step("back", ["root"]), name: "[backend 1/1] RUN build" },
    step("release", ["front", "back"]),
    step("unrelated"),
  ];
  expect([...connectedStageSteps(steps, "frontend")].sort()).toEqual(["front", "release", "root"]);
});
