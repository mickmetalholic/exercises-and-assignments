// Hash map
export default function twoSum(nums: number[], target: number): number[] {
  const seen = new Map<number, number>()
  for (const [i, x] of nums.entries()) {
    const j = seen.get(target - x)
    if (j !== undefined) return [j, i]
    seen.set(x, i)
  }
  return []
}
