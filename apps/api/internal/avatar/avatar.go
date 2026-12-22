// Package avatar checks the images players use as avatars.
package avatar

import (
	"bytes"
	"errors"
	"image"
	_ "image/jpeg"
	_ "image/png"
	"net/http"
)

const (
	MaxBytes = 256 << 10
	minSide  = 32
	maxSide  = 1024
)

var (
	ErrTooLarge = errors.New("avatar must be 256 KB or smaller")
	ErrNotImage = errors.New("avatar must be a JPEG or PNG image")
	ErrBadSize  = errors.New("avatar must be between 32 and 1024 pixels on each side")
)

// Check returns the image's content type, or why it can't be an avatar.
func Check(img []byte) (string, error) {
	if len(img) > MaxBytes {
		return "", ErrTooLarge
	}
	contentType := http.DetectContentType(img)
	if contentType != "image/jpeg" && contentType != "image/png" {
		return "", ErrNotImage
	}
	config, _, err := image.DecodeConfig(bytes.NewReader(img))
	if err != nil {
		return "", ErrNotImage
	}
	if config.Width < minSide || config.Height < minSide || config.Width > maxSide || config.Height > maxSide {
		return "", ErrBadSize
	}
	return contentType, nil
}
