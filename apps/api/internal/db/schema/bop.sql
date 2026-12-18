-- sql/api-role.sql creates the schema before goose runs, so the migrations never do. Declared here only so sqlc knows it.
create schema bop;
