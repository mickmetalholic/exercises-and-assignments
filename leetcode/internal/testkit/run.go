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
		if err := json.Unmarshal(data, &group); err != nil {
			t.Fatalf("Could not read test cases from %s: %v", name, err)
		}
		if group == nil {
			t.Fatalf("%s must contain a JSON array.", name)
		}
		cases = append(cases, group...)
	}
	if len(cases) == 0 {
		t.Fatal("Add at least one test case to cases.json.")
	}
	fn := reflect.ValueOf(solution)
	for i, c := range cases {
		t.Run(strconv.Itoa(i+1), func(t *testing.T) {
			input, _ := json.Marshal(c.Args)
			t.Logf("args: %s", input)
			if len(c.Want) == 0 || c.Args == nil {
				t.Fatal("Each test case must include args and want.")
			}
			sig := fn.Type()
			if sig.NumIn() != len(c.Args) {
				t.Fatalf("Argument count mismatch: expected %d, got %d.", sig.NumIn(), len(c.Args))
			}
			args := make([]reflect.Value, len(c.Args))
			for j, raw := range c.Args {
				ptr := reflect.New(sig.In(j))
				if err := json.Unmarshal(raw, ptr.Interface()); err != nil {
					t.Fatalf("Argument %d: %v", j+1, err)
				}
				args[j] = ptr.Elem()
			}
			if c.InPlace && (sig.NumOut() != 0 || len(args) == 0) {
				t.Fatal("inPlace requires a function with at least one argument and no return value.")
			}
			if !c.InPlace && sig.NumOut() != 1 {
				t.Fatal("Expected one return value. For in-place solutions, set inPlace to true.")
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
		t.Fatalf("Expected an array for unordered comparison, got %s.", raw)
	}
	keys := make([]string, len(items))
	for i, item := range items {
		b, _ := json.Marshal(item)
		keys[i] = string(b)
	}
	sort.Strings(keys)
	return keys
}
