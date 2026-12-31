// Made by Farbod Yekta.
package main

import "math"

func mathLog10(x float64) float64 { return math.Log10(math.Max(x, 1e-12)) }
