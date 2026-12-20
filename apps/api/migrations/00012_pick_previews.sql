-- +goose Up
alter table bop.picks add column preview_url text;

-- +goose Down
alter table bop.picks drop column preview_url;
