package main

import (
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

func fixture(t *testing.T) string {
	t.Helper()
	dir := t.TempDir()
	for name, s := range map[string]string{"index.html": "Atrium", "data/catalog.json": "{}", "apps/index.html": "Apps", "app.mjs": "export {}", "data/book.txt": "ABCDEFG"} {
		p := filepath.Join(dir, name)
		if err := os.MkdirAll(filepath.Dir(p), 0755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(p, []byte(s), 0644); err != nil {
			t.Fatal(err)
		}
	}
	return dir
}

func TestSiteRequired(t *testing.T) {
	dir := fixture(t)
	if err := os.Remove(filepath.Join(dir, "data", "catalog.json")); err != nil {
		t.Fatal(err)
	}
	if root, err := openSite(dir); err == nil {
		root.Close()
		t.Fatal("accepted missing catalog")
	}
}

func TestPublicRoutes(t *testing.T) {
	root, err := openSite(fixture(t))
	if err != nil {
		t.Fatal(err)
	}
	defer root.Close()
	serve := handler(root)
	for _, test := range []struct {
		method, host, route string
		status              int
		body                string
	}{
		{"GET", addr, "/", 200, "Atrium"},
		{"GET", addr, "/apps/", 200, "Apps"},
		{"GET", addr, "/apps", 301, ""},
		{"GET", addr, "/app.mjs", 200, "export {}"},
		{"HEAD", addr, "/data/catalog.json", 200, ""},
		{"GET", addr, "/data/book.txt", 206, "BCD"},
		{"GET", addr, "/data/", 404, ""},
		{"GET", addr, "/%2e%2e/secret", 404, ""},
		{"GET", addr, "/data%5cbook.txt", 404, ""},
		{"GET", "unrelated.invalid", "/", 403, ""},
		{"POST", addr, "/", 405, ""},
	} {
		t.Run(test.method+test.host+test.route, func(t *testing.T) {
			req := httptest.NewRequest(test.method, "http://"+test.host+test.route, nil)
			if test.status == 206 {
				req.Header.Set("Range", "bytes=1-3")
			}
			out := httptest.NewRecorder()
			serve.ServeHTTP(out, req)
			if out.Code != test.status || (test.status < 300 && out.Body.String() != test.body) {
				t.Fatalf("got %d %q", out.Code, out.Body.String())
			}
			if test.route == "/app.mjs" && out.Header().Get("Content-Type") != "text/javascript; charset=utf-8" {
				t.Fatal(out.Header())
			}
		})
	}
}

func TestOutsideLink(t *testing.T) {
	dir := fixture(t)
	if err := os.Symlink(filepath.Join(fixture(t), "index.html"), filepath.Join(dir, "escape")); err != nil {
		t.Skip(err)
	}
	root, err := openSite(dir)
	if err != nil {
		t.Fatal(err)
	}
	defer root.Close()
	out := httptest.NewRecorder()
	handler(root).ServeHTTP(out, httptest.NewRequest(http.MethodGet, home+"escape", nil))
	if out.Code != 404 {
		t.Fatal(out.Code)
	}
}
