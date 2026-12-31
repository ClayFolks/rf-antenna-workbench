// Made by Farbod Yekta.
package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"net/http"
	"strconv"
)

func q(r *http.Request, k string, def float64) float64 {
	if v := r.URL.Query().Get(k); v != "" {
		if f, err := strconv.ParseFloat(v, 64); err == nil {
			return f
		}
	}
	return def
}

func writeJSON(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(v)
}

func main() {
	port := flag.Int("port", 8789, "listen port")
	flag.Parse()
	http.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, map[string]string{"status": "ok", "publisher": "ClayFolks"})
	})
	http.HandleFunc("/link-budget", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, LinkBudget(Link{q(r, "freq", 2400), q(r, "dist", 5), q(r, "tx", 20), q(r, "gtx", 12), q(r, "grx", 12), q(r, "ltx", 1), q(r, "lrx", 1), q(r, "sens", -85)}))
	})
	http.HandleFunc("/smith", func(w http.ResponseWriter, r *http.Request) {
		g := ReflectionMag(q(r, "r", 25), q(r, "x", -40), q(r, "z0", 50))
		writeJSON(w, map[string]float64{"gamma_mag": g, "vswr": VSWR(g), "return_loss_db": -20 * mathLog10(g)})
	})
	http.HandleFunc("/fresnel", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, map[string]float64{"radius_m": FresnelRadius(1, q(r, "freq", 2400), q(r, "d1", 2.5), q(r, "d2", 2.5))})
	})
	http.HandleFunc("/coax", func(w http.ResponseWriter, r *http.Request) {
		a, z := CoaxAttenuationDbPerM(q(r, "freq", 1000)*1e6, q(r, "d", 0.9), q(r, "D", 2.95), q(r, "eps", 2.1), 0.0002, 5.8e7)
		writeJSON(w, map[string]float64{"attenuation_db_per_100m": a * 100, "z0_ohm": z})
	})
	http.HandleFunc("/pattern", func(w http.ResponseWriter, r *http.Request) {
		n := int(q(r, "n", 8))
		out := []map[string]float64{}
		for deg := -90.0; deg <= 90.0; deg += 5 {
			out = append(out, map[string]float64{"theta_deg": deg, "af": ArrayFactor(n, q(r, "spacing", 0.5), q(r, "steer", 0), deg*3.141592653589793/180)})
		}
		writeJSON(w, out)
	})
	fmt.Printf("RF workbench API on http://127.0.0.1:%d\n", *port)
	http.ListenAndServe(fmt.Sprintf("127.0.0.1:%d", *port), nil)
}
