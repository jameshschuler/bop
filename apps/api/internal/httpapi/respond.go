package httpapi

import (
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"

	"github.com/jameshschuler/bop/apps/api/internal/httpjson"
)

type apiError struct {
	status  int
	message string
}

func (e apiError) Error() string {
	return e.message
}

func badRequest(message string) error {
	return apiError{status: http.StatusBadRequest, message: message}
}

func tooLarge(message string) error {
	return apiError{status: http.StatusRequestEntityTooLarge, message: message}
}

func notFound(message string) error {
	return apiError{status: http.StatusNotFound, message: message}
}

func forbidden(message string) error {
	return apiError{status: http.StatusForbidden, message: message}
}

func conflict(message string) error {
	return apiError{status: http.StatusConflict, message: message}
}

type handlerFunc func(w http.ResponseWriter, r *http.Request) error

func handle(fn handlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		err := fn(w, r)
		if err == nil {
			return
		}
		if apiErr, ok := errors.AsType[apiError](err); ok {
			httpjson.Error(w, apiErr.status, apiErr.message)
			return
		}
		slog.Error("request failed", "method", r.Method, "path", r.URL.Path, "err", err)
		httpjson.Error(w, http.StatusInternalServerError, "internal server error")
	}
}

const maxBodyBytes = 1 << 20

func decodeJSON(w http.ResponseWriter, r *http.Request, dst any) error {
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxBodyBytes))
	decoder.DisallowUnknownFields()
	err := decoder.Decode(dst)
	if err == nil && decoder.Decode(&struct{}{}) != io.EOF {
		err = errors.New("trailing data after JSON body")
	}
	if _, ok := errors.AsType[*http.MaxBytesError](err); ok {
		return tooLarge("request body is too large")
	}
	if err != nil {
		return badRequest("invalid request body")
	}
	return nil
}
