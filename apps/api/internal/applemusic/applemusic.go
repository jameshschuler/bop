package applemusic

import (
	"context"
	"crypto/ecdsa"
	"crypto/rand"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"encoding/pem"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"time"
)

const (
	searchLimit    = 10
	maxQueryLength = 100
	artworkSize    = "300"
	tokenLifetime  = time.Hour
	maxErrorBytes  = 500
)

var ErrNotFound = errors.New("song not found")

var songID = regexp.MustCompile(`^[0-9]{1,20}$`)

type Song struct {
	ID         string  `json:"id"`
	Title      string  `json:"title"`
	Artist     string  `json:"artist"`
	ArtworkURL *string `json:"artworkUrl"`
	PreviewURL *string `json:"previewUrl"`
	ISRC       *string `json:"-"`
}

// Client searches the Apple Music catalog with the app's developer token, so players don't need Apple Music to pick.
type Client struct {
	teamID     string
	keyID      string
	key        *ecdsa.PrivateKey
	storefront string
	apiURL     string
	http       *http.Client
}

// New takes the MusicKit private key as PEM text. Its line breaks may be written as \n, so it fits on one line in an env file.
func New(teamID, keyID, privateKey, storefront string) (*Client, error) {
	key, err := parseKey(privateKey)
	if err != nil {
		return nil, err
	}
	return &Client{
		teamID:     teamID,
		keyID:      keyID,
		key:        key,
		storefront: storefront,
		apiURL:     "https://api.music.apple.com/v1",
		http:       &http.Client{Timeout: 5 * time.Second},
	}, nil
}

func parseKey(text string) (*ecdsa.PrivateKey, error) {
	block, _ := pem.Decode([]byte(strings.ReplaceAll(text, `\n`, "\n")))
	if block == nil {
		return nil, errors.New("apple music private key is not PEM")
	}
	parsed, err := x509.ParsePKCS8PrivateKey(block.Bytes)
	if err != nil {
		return nil, fmt.Errorf("parse apple music private key: %w", err)
	}
	key, ok := parsed.(*ecdsa.PrivateKey)
	if !ok {
		return nil, errors.New("apple music private key is not an EC key")
	}
	return key, nil
}

func (c *Client) Search(ctx context.Context, query string) ([]Song, error) {
	query = strings.TrimSpace(query)
	if query == "" {
		return []Song{}, nil
	}
	if runes := []rune(query); len(runes) > maxQueryLength {
		query = string(runes[:maxQueryLength])
	}
	params := url.Values{"term": {query}, "types": {"songs"}, "limit": {strconv.Itoa(searchLimit)}}
	var body struct {
		Results struct {
			Songs struct {
				Data []apiSong `json:"data"`
			} `json:"songs"`
		} `json:"results"`
	}
	if err := c.get(ctx, "/search?"+params.Encode(), &body); err != nil {
		return nil, err
	}
	songs := make([]Song, 0, len(body.Results.Songs.Data))
	for _, item := range body.Results.Songs.Data {
		songs = append(songs, item.song())
	}
	return songs, nil
}

func (c *Client) Song(ctx context.Context, id string) (Song, error) {
	if !songID.MatchString(id) {
		return Song{}, ErrNotFound
	}
	var body struct {
		Data []apiSong `json:"data"`
	}
	if err := c.get(ctx, "/songs/"+id, &body); err != nil {
		return Song{}, err
	}
	if len(body.Data) == 0 {
		return Song{}, ErrNotFound
	}
	return body.Data[0].song(), nil
}

type apiSong struct {
	ID         string `json:"id"`
	Attributes struct {
		Name       string `json:"name"`
		ArtistName string `json:"artistName"`
		ISRC       string `json:"isrc"`
		Artwork    struct {
			URL string `json:"url"`
		} `json:"artwork"`
		Previews []struct {
			URL string `json:"url"`
		} `json:"previews"`
	} `json:"attributes"`
}

func (s apiSong) song() Song {
	song := Song{ID: s.ID, Title: s.Attributes.Name, Artist: s.Attributes.ArtistName}
	if template := s.Attributes.Artwork.URL; template != "" {
		artwork := strings.NewReplacer("{w}", artworkSize, "{h}", artworkSize).Replace(template)
		song.ArtworkURL = &artwork
	}
	if len(s.Attributes.Previews) > 0 && s.Attributes.Previews[0].URL != "" {
		song.PreviewURL = &s.Attributes.Previews[0].URL
	}
	if s.Attributes.ISRC != "" {
		song.ISRC = &s.Attributes.ISRC
	}
	return song
}

func (c *Client) get(ctx context.Context, path string, dst any) error {
	token, err := c.developerToken(time.Now())
	if err != nil {
		return err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, c.apiURL+"/catalog/"+url.PathEscape(c.storefront)+path, nil)
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Bearer "+token)
	res, err := c.http.Do(req)
	if err != nil {
		return fmt.Errorf("call apple music: %w", err)
	}
	defer func() { _ = res.Body.Close() }()

	switch res.StatusCode {
	case http.StatusOK:
	case http.StatusNotFound:
		return ErrNotFound
	default:
		body, _ := io.ReadAll(io.LimitReader(res.Body, maxErrorBytes))
		return fmt.Errorf("apple music returned %d: %s", res.StatusCode, strings.TrimSpace(string(body)))
	}
	if err := json.NewDecoder(res.Body).Decode(dst); err != nil {
		return fmt.Errorf("decode apple music response: %w", err)
	}
	return nil
}

func (c *Client) developerToken(now time.Time) (string, error) {
	header, err := json.Marshal(map[string]string{"alg": "ES256", "kid": c.keyID})
	if err != nil {
		return "", err
	}
	claims, err := json.Marshal(map[string]any{"iss": c.teamID, "iat": now.Unix(), "exp": now.Add(tokenLifetime).Unix()})
	if err != nil {
		return "", err
	}
	unsigned := encode(header) + "." + encode(claims)
	hash := sha256.Sum256([]byte(unsigned))
	r, s, err := ecdsa.Sign(rand.Reader, c.key, hash[:])
	if err != nil {
		return "", fmt.Errorf("sign apple music token: %w", err)
	}
	signature := make([]byte, 64)
	r.FillBytes(signature[:32])
	s.FillBytes(signature[32:])
	return unsigned + "." + encode(signature), nil
}

func encode(b []byte) string {
	return base64.RawURLEncoding.EncodeToString(b)
}
