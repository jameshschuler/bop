-- +goose Up
alter table bop.leagues add column allow_guests boolean not null default false;

-- +goose Down
alter table bop.leagues drop column allow_guests;
