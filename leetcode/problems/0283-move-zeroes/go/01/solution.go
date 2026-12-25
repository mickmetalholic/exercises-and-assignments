package solution

func moveZeroes(nums []int) {
	write := 0
	for _, x := range nums {
		if x != 0 {
			nums[write] = x
			write++
		}
	}
	for i := write; i < len(nums); i++ {
		nums[i] = 0
	}
}
