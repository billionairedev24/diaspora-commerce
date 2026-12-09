package httpapi

import "strings"

// RetailBuilderPatterns are the staff product builder's mounted route patterns (for the route drift guard).
func RetailBuilderPatterns() []string {
	out := make([]string, 0, len(retailBuilderRoutes))
	for k := range retailBuilderRoutes {
		if p, ok := retailBuilderRoute(strings.Replace(k, " ", " "+sellerPrefix, 1)); ok {
			out = append(out, p)
		}
	}
	return out
}
