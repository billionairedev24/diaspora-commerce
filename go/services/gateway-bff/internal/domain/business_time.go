package domain

import (
	"time"
	_ "time/tzdata" // the container image has no zone files
)

// BusinessZone is the business clock: days and times in reports are Central time.
var BusinessZone = mustZone("America/Chicago")

func mustZone(name string) *time.Location {
	loc, err := time.LoadLocation(name)
	if err != nil {
		panic(err)
	}
	return loc
}
