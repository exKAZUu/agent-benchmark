import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const entry = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "index.ts");

async function runCli(args: string[]) {
  const proc = Bun.spawn(["bun", "run", entry, ...args], {
    stdout: "pipe",
    stderr: "pipe",
  });

  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);

  return {
    stdout: stdout.trim(),
    stderr: stderr.trim(),
    exitCode,
  };
}

describe("cli", () => {
  test("hello prints the current text", async () => {
    const result = await runCli(["hello"]);
    expect(result.exitCode).toBe(0);
    expect(result.stderr).toBe("");
    expect(result.stdout).toBe("Hello, World!");
  });

  test.each([
    ["-2.5", "+", "3", "0.5"],
    ["2", "-", "-3", "5"],
    ["-1.5", "*", "2", "-3"],
    ["7.5", "/", "-2.5", "-3"],
    ["-13", "%", "5", "-3"],
    ["7.5", "%", "2", "1.5"],
    ["0", "+", "0", "0"],
  ])("calc %s %s %s prints %s", async (left, operator, right, expected) => {
    const result = await runCli(["calc", left, operator, right]);
    expect(result.exitCode).toBe(0);
    expect(result.stderr).toBe("");
    expect(result.stdout).toBe(expected);
  });

  test.each(["", "   ", "abc", "NaN", "Infinity", "-Infinity"])(
    "calc rejects invalid operand %j on either side",
    async (operand) => {
      for (const args of [[operand, "+", "3"], ["3", "+", operand]]) {
        const result = await runCli(["calc", ...args]);
        expect(result.exitCode).not.toBe(0);
        expect(result.stdout).toBe("");
        expect(result.stderr).toContain("error:");
      }
    },
  );

  test.each([
    [["calc", "2", "^", "3"], "operator"],
    [["calc", "2", "+"], "missing required argument"],
    [["calc", "2", "+", "3", "4"], "too many arguments"],
    [["unknown"], "unknown command"],
    [["hello", "--unknown"], "unknown option"],
  ] satisfies [string[], string][])("rejects malformed command %j", async (args, diagnostic) => {
    const result = await runCli(args);
    expect(result.exitCode).not.toBe(0);
    expect(result.stdout).toBe("");
    expect(result.stderr).toContain(diagnostic);
  });
});
