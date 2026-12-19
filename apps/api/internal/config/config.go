package config

import (
	"errors"
	"os"
	"strings"
)

type Config struct {
	Port                   string
	DatabaseURL            string
	SupabaseURL            string
	SupabasePublishableKey string
	AllowedOrigins         []string
	AppleMusicTeamID       string
	AppleMusicKeyID        string
	AppleMusicPrivateKey   string
	AppleMusicStorefront   string
}

func Load() (Config, error) {
	cfg := Config{
		Port:                   getenv("PORT", "8180"),
		DatabaseURL:            os.Getenv("DATABASE_URL"),
		SupabaseURL:            os.Getenv("SUPABASE_URL"),
		SupabasePublishableKey: os.Getenv("SUPABASE_PUBLISHABLE_KEY"),
		AllowedOrigins:         splitList(getenv("ALLOWED_ORIGINS", "http://localhost:3100")),
		AppleMusicTeamID:       os.Getenv("APPLE_MUSIC_TEAM_ID"),
		AppleMusicKeyID:        os.Getenv("APPLE_MUSIC_KEY_ID"),
		AppleMusicPrivateKey:   os.Getenv("APPLE_MUSIC_PRIVATE_KEY"),
		AppleMusicStorefront:   getenv("APPLE_MUSIC_STOREFRONT", "us"),
	}

	var missing []string
	if cfg.DatabaseURL == "" {
		missing = append(missing, "DATABASE_URL")
	}
	if cfg.SupabaseURL == "" {
		missing = append(missing, "SUPABASE_URL")
	}
	if cfg.SupabasePublishableKey == "" {
		missing = append(missing, "SUPABASE_PUBLISHABLE_KEY")
	}
	if cfg.AppleMusicTeamID == "" {
		missing = append(missing, "APPLE_MUSIC_TEAM_ID")
	}
	if cfg.AppleMusicKeyID == "" {
		missing = append(missing, "APPLE_MUSIC_KEY_ID")
	}
	if cfg.AppleMusicPrivateKey == "" {
		missing = append(missing, "APPLE_MUSIC_PRIVATE_KEY")
	}
	if len(missing) > 0 {
		return Config{}, errors.New("missing required env: " + strings.Join(missing, ", "))
	}
	return cfg, nil
}

func getenv(key, fallback string) string {
	if value := os.Getenv(key); value != "" {
		return value
	}
	return fallback
}

func splitList(value string) []string {
	var items []string
	for item := range strings.SplitSeq(value, ",") {
		if item = strings.TrimSpace(item); item != "" {
			items = append(items, item)
		}
	}
	return items
}
