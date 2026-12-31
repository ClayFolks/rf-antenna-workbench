// Made by Farbod Yekta.
// RF Spectrum & Antenna Propagation Workbench - RF link-budget and transmission-line engine.
package main

import (
	"math"
)

const c0 = 299792458.0

// FSPLDb returns free-space path loss in dB (distance km, frequency MHz).
func FSPLDb(dKm, fMHz float64) float64 {
	return 32.44 + 20*math.Log10(dKm) + 20*math.Log10(fMHz)
}

type Link struct {
	FreqMHz, DistKm, TxDBm, TxGainDBi, RxGainDBi, TxLossDb, RxLossDb, RxSensDBm float64
}

type LinkResult struct {
	FSPLDb   float64 `json:"fspl_db"`
	EIRPDBm  float64 `json:"eirp_dbm"`
	RxDBm    float64 `json:"rx_power_dbm"`
	MarginDb float64 `json:"fade_margin_db"`
}

func LinkBudget(l Link) LinkResult {
	fspl := FSPLDb(l.DistKm, l.FreqMHz)
	eirp := l.TxDBm - l.TxLossDb + l.TxGainDBi
	rx := eirp - fspl + l.RxGainDBi - l.RxLossDb
	return LinkResult{fspl, eirp, rx, rx - l.RxSensDBm}
}

// Reflection returns magnitude of Gamma for load R+jX relative to z0.
func ReflectionMag(r, x, z0 float64) float64 {
	num := math.Hypot(r-z0, x)
	den := math.Hypot(r+z0, x)
	return num / den
}

func VSWR(g float64) float64 {
	g = math.Min(g, 0.999999)
	return (1 + g) / (1 - g)
}

// FresnelRadius metres; distances km, frequency MHz.
func FresnelRadius(n int, fMHz, d1, d2 float64) float64 {
	return 17.32 * math.Sqrt(float64(n)*d1*d2/((fMHz/1000)*(d1+d2)))
}

func CoaxAttenuationDbPerM(f, innerMm, outerMm, epsR, tanD, sigma float64) (float64, float64) {
	a := innerMm / 2000
	b := outerMm / 2000
	rs := math.Sqrt(math.Pi * f * 4e-7 * math.Pi / sigma)
	z0 := 59.9584916 / math.Sqrt(epsR) * math.Log(b/a)
	ac := rs / (4 * math.Pi * z0) * (1/a + 1/b)
	ad := math.Pi * f * math.Sqrt(epsR) * tanD / c0
	return 8.685889638 * (ac + ad), z0
}

func WaveguideCutoffHz(aMm float64) float64 { return c0 / (2 * aMm / 1000) }

// ArrayFactor returns the normalised linear array factor for N elements, spacing in wavelengths, steering in degrees.
func ArrayFactor(n int, spacing, steerDeg, theta float64) float64 {
	beta := -2 * math.Pi * spacing * math.Sin(steerDeg*math.Pi/180)
	psi := 2*math.Pi*spacing*math.Sin(theta) + beta
	den := math.Sin(psi / 2)
	if math.Abs(den) < 1e-9 {
		return 1
	}
	return math.Abs(math.Sin(float64(n)*psi/2)/den) / float64(n)
}
