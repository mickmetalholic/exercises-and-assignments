export default function moveZeroes(nums: number[]): void {
  let write = 0
  for (const x of nums) {
    if (x !== 0) nums[write++] = x
  }
  nums.fill(0, write)
}
