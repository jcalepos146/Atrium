package main

import (
	"archive/zip"
	"bytes"
	"crypto/sha256"
	"fmt"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestUpdate(t *testing.T) {
	dataDir = t.TempDir()
	var b bytes.Buffer
	z := zip.NewWriter(&b)
	for name, s := range map[string]string{"index.html": "<h1>Test local update</h1>", "atrium-app.txt": "quiz"} {
		f, _ := z.Create(name)
		f.Write([]byte(s))
	}
	z.Close()
	if _, e := packageReader(b.Bytes(), "lect"); e == nil {
		t.Fatal("accepted wrong app")
	}
	call := func(path, digest string) *httptest.ResponseRecorder {
		r := httptest.NewRequest("POST", home+"/apps/"+path+"?id=quiz", bytes.NewReader(b.Bytes()))
		r.Header.Set("Origin", home)
		r.Header.Set("X-Atrium", "desktop")
		r.Header.Set("X-Digest", digest)
		w := httptest.NewRecorder()
		handler(w, r)
		return w
	}
	if call("install", "bad").Code == 200 {
		t.Fatal("accepted wrong digest")
	}
	if w := call("install", fmt.Sprintf("%x", sha256.Sum256(b.Bytes()))); w.Code != 200 {
		t.Fatal(w.Body.String())
	}
	delete(active, "quiz")
	out := httptest.NewRecorder()
	handler(out, httptest.NewRequest("GET", home+"/quiz/", nil))
	if !strings.Contains(out.Body.String(), "Test local update") {
		t.Fatal(out.Body.String())
	}
	if call("restore", "").Code != 200 || call("status", "").Body.String() != "Bundled edition" {
		t.Fatal("restore failed")
	}
}
