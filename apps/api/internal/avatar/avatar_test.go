package avatar

import (
	"bytes"
	"errors"
	"image"
	"image/jpeg"
	"image/png"
	"testing"
)

func encodePNG(t *testing.T, width, height int) []byte {
	t.Helper()
	var buf bytes.Buffer
	if err := png.Encode(&buf, image.NewRGBA(image.Rect(0, 0, width, height))); err != nil {
		t.Fatal(err)
	}
	return buf.Bytes()
}

func encodeJPEG(t *testing.T, width, height int) []byte {
	t.Helper()
	var buf bytes.Buffer
	if err := jpeg.Encode(&buf, image.NewRGBA(image.Rect(0, 0, width, height)), nil); err != nil {
		t.Fatal(err)
	}
	return buf.Bytes()
}

func TestCheck(t *testing.T) {
	tests := []struct {
		name     string
		img      []byte
		wantType string
		wantErr  error
	}{
		{"jpeg", encodeJPEG(t, 256, 256), "image/jpeg", nil},
		{"png", encodePNG(t, 256, 256), "image/png", nil},
		{"smallest side", encodePNG(t, 32, 32), "image/png", nil},
		{"largest side", encodePNG(t, 1024, 1024), "image/png", nil},
		{"too small", encodePNG(t, 31, 64), "", ErrBadSize},
		{"too wide", encodePNG(t, 1025, 256), "", ErrBadSize},
		{"text", []byte("hello, this is not an image"), "", ErrNotImage},
		{"empty", nil, "", ErrNotImage},
		{"truncated png", encodePNG(t, 256, 256)[:20], "", ErrNotImage},
		{"over the byte limit", make([]byte, MaxBytes+1), "", ErrTooLarge},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := Check(tt.img)
			if !errors.Is(err, tt.wantErr) || got != tt.wantType {
				t.Errorf("Check() = %q, %v, want %q, %v", got, err, tt.wantType, tt.wantErr)
			}
		})
	}
}
