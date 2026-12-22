// Package gravatar fetches a player's Gravatar image so the API can keep its own copy. Other players
// never see the Gravatar URL, because it carries a hash of the player's email.
package gravatar

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

const (
	URL  = "https://gravatar.com"
	size = "256"
)

var ErrNotFound = errors.New("no Gravatar for this email")

type Client struct {
	baseURL  string
	maxBytes int64
	client   *http.Client
}

func New(baseURL string, maxBytes int64) *Client {
	return &Client{
		baseURL:  strings.TrimRight(baseURL, "/"),
		maxBytes: maxBytes,
		client:   &http.Client{Timeout: 5 * time.Second},
	}
}

func (c *Client) Image(ctx context.Context, email string) ([]byte, error) {
	hash := sha256.Sum256([]byte(strings.ToLower(strings.TrimSpace(email))))
	url := c.baseURL + "/avatar/" + hex.EncodeToString(hash[:]) + "?s=" + size + "&d=404"
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return nil, err
	}
	res, err := c.client.Do(req)
	if err != nil {
		return nil, fmt.Errorf("call gravatar: %w", err)
	}
	defer func() { _ = res.Body.Close() }()

	switch res.StatusCode {
	case http.StatusOK:
	case http.StatusNotFound:
		return nil, ErrNotFound
	default:
		return nil, fmt.Errorf("gravatar returned %d", res.StatusCode)
	}
	return io.ReadAll(io.LimitReader(res.Body, c.maxBytes+1))
}
