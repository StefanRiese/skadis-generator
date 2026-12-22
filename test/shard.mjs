// Share of the test cases this process runs: `node model.test.mjs 2/4` takes
// every fourth case starting with the second; without an argument all of them.
export function shard(cases) {
  if (!process.argv[2]) return cases;
  const [i, n] = process.argv[2].split("/").map(Number);
  if (!(i >= 1 && i <= n)) throw new Error(`bad shard ${process.argv[2]}, expected e.g. 2/4`);
  return cases.filter((_, k) => k % n === i - 1);
}
