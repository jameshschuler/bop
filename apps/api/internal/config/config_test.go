package config

import (
	"slices"
	"testing"
)

func setRequired(t *testing.T) {
	t.Helper()
	t.Setenv("DATABASE_URL", "postgres://localhost:5432/postgres")
	t.Setenv("SUPABASE_URL", "https://example.supabase.co")
	t.Setenv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test")
	t.Setenv("APPLE_MUSIC_TEAM_ID", "TEAM123456")
	t.Setenv("APPLE_MUSIC_KEY_ID", "KEY1234567")
	t.Setenv("APPLE_MUSIC_PRIVATE_KEY", "-----BEGIN PRIVATE KEY-----")
}

func TestLoadDefaults(t *testing.T) {
	setRequired(t)
	t.Setenv("PORT", "")
	t.Setenv("ALLOWED_ORIGINS", "")
	t.Setenv("APPLE_MUSIC_STOREFRONT", "")

	cfg, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	if cfg.Port != "8180" {
		t.Errorf("Port = %q, want 8180", cfg.Port)
	}
	if cfg.AppleMusicStorefront != "us" {
		t.Errorf("AppleMusicStorefront = %q, want us", cfg.AppleMusicStorefront)
	}
	if !slices.Equal(cfg.AllowedOrigins, []string{"http://localhost:3100"}) {
		t.Errorf("AllowedOrigins = %v, want [http://localhost:3100]", cfg.AllowedOrigins)
	}
}

func TestLoadSplitsAllowedOrigins(t *testing.T) {
	setRequired(t)
	t.Setenv("ALLOWED_ORIGINS", "https://bop.onrender.com, http://localhost:3100,")

	cfg, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	want := []string{"https://bop.onrender.com", "http://localhost:3100"}
	if !slices.Equal(cfg.AllowedOrigins, want) {
		t.Errorf("AllowedOrigins = %v, want %v", cfg.AllowedOrigins, want)
	}
}

func TestLoadMissingRequired(t *testing.T) {
	t.Setenv("DATABASE_URL", "")
	t.Setenv("SUPABASE_URL", "")
	t.Setenv("SUPABASE_PUBLISHABLE_KEY", "")
	t.Setenv("APPLE_MUSIC_TEAM_ID", "")
	t.Setenv("APPLE_MUSIC_KEY_ID", "")
	t.Setenv("APPLE_MUSIC_PRIVATE_KEY", "")

	_, err := Load()
	if err == nil {
		t.Fatal("Load() error = nil, want missing env error")
	}
	if got, want := err.Error(), "missing required env: DATABASE_URL, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, APPLE_MUSIC_TEAM_ID, APPLE_MUSIC_KEY_ID, APPLE_MUSIC_PRIVATE_KEY"; got != want {
		t.Errorf("error = %q, want %q", got, want)
	}
}
