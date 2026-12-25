// Package testkit runs the shared JSON examples as native Go subtests.
package testkit

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"reflect"
	"sort"
	"strconv"
	"testing"
)

type example struct {
	Args      []json.RawMessage `json:"args"`
	Want      json.RawMessage   `json:"want"`
	Unordered bool              `json:"unordered"`
	InPlace   bool              `json:"inPlace"`
}

func Run(t *testing.T, solution any) {
	t.Helper()
	var cases []example
	for _, name := range []string{"cases.json", "cases.local.json"} {
		data, err := os.ReadFile(filepath.Join("..", "..", name))
		if name == "cases.local.json" && errors.Is(err, os.ErrNotExist) {
			continue
		}
		if err != nil {
			t.Fatal(err)
		}
		var group []example
		if err := json.Unmarshal(data, &group); err != nil || group == nil {
			t.Fatalf("%s 需要 JSON 数组，收到错误 %v", name, err)
		}
		cases = append(cases, group...)
	}
	if len(cases) == 0 {
		t.Fatal("cases.json 为空，请先添加用例")
	}
	fn := reflect.ValueOf(solution)
	for i, c := range cases {
		t.Run(strconv.Itoa(i+1), func(t *testing.T) {
			input, _ := json.Marshal(c.Args)
			t.Logf("args: %s", input)
			if len(c.Want) == 0 || c.Args == nil {
				t.Fatal("每条用例需要 args 和 want")
			}
			sig := fn.Type()
			if sig.NumIn() != len(c.Args) {
				t.Fatalf("函数需要 %d 个参数，收到 %d 个", sig.NumIn(), len(c.Args))
			}
			args := make([]reflect.Value, len(c.Args))
			for j, raw := range c.Args {
				ptr := reflect.New(sig.In(j))
				if err := json.Unmarshal(raw, ptr.Interface()); err != nil {
					t.Fatalf("第 %d 个参数: %v", j+1, err)
				}
				args[j] = ptr.Elem()
			}
			if c.InPlace && (sig.NumOut() != 0 || len(args) == 0) {
				t.Fatal("inPlace 需要无返回值且至少有一个参数的函数")
			}
			if !c.InPlace && sig.NumOut() != 1 {
				t.Fatal("需要一个返回值，原地修改题请设置 inPlace")
			}
			out := fn.Call(args)
			if c.InPlace {
				out = args
			}
			got, err := json.Marshal(out[0].Interface())
			if err != nil {
				t.Fatal(err)
			}
			if !reflect.DeepEqual(normalize(t, got, c.Unordered), normalize(t, c.Want, c.Unordered)) {
				t.Fatalf("want: %s\n got: %s", c.Want, got)
			}
		})
	}
}

// Compare JSON values, ignoring only the outer array's order when requested.
func normalize(t *testing.T, raw []byte, unordered bool) any {
	t.Helper()
	var value any
	if err := json.Unmarshal(raw, &value); err != nil {
		t.Fatal(err)
	}
	if !unordered {
		return value
	}
	items, ok := value.([]any)
	if !ok {
		t.Fatalf("unordered 需要数组，收到 %s", raw)
	}
	keys := make([]string, len(items))
	for i, item := range items {
		b, _ := json.Marshal(item)
		keys[i] = string(b)
	}
	sort.Strings(keys)
	return keys
}
