package main

import (
	"archive/zip"
	"bytes"
	"crypto/sha256"
	"fmt"
	"io"
	"io/fs"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
)

var packages sync.RWMutex
var active = map[string]*zip.Reader{}

func packageReader(raw []byte, id string) (*zip.Reader, error) {
	z, err := zip.NewReader(bytes.NewReader(raw), int64(len(raw)))
	if err != nil {
		return nil, err
	}
	bad := fmt.Errorf("Use a built Atrium app ZIP with index.html and atrium-app.txt at its root")
	if len(z.File) > 20000 {
		return nil, bad
	}
	names := map[string]bool{}
	var size uint64
	for _, f := range z.File {
		n := strings.TrimSuffix(f.Name, "/")
		if !fs.ValidPath(n) || strings.ContainsAny(n, "\\:") || names[n] || f.UncompressedSize64 > 32<<20 || (!f.Mode().IsRegular() && !f.FileInfo().IsDir()) {
			return nil, bad
		}
		names[n] = true
		size += f.UncompressedSize64
		if size > 300<<20 {
			return nil, bad
		}
		if f.FileInfo().IsDir() {
			continue
		}
		rd, e := f.Open()
		if e != nil {
			return nil, e
		}
		count, e := io.Copy(io.Discard, io.LimitReader(rd, 32<<20+1))
		rd.Close()
		if e != nil || uint64(count) != f.UncompressedSize64 {
			return nil, bad
		}
	}
	marker, err := fs.ReadFile(z, "atrium-app.txt")
	if err != nil || strings.TrimSpace(string(marker)) != id {
		return nil, bad
	}
	entry, err := fs.Stat(z, "index.html")
	if err != nil || entry.IsDir() || entry.Size() == 0 {
		return nil, bad
	}
	return z, nil
}
func pkgFile(id string) string { return filepath.Join(dataDir, id+"-active.zip") }
func appManager(w http.ResponseWriter, r *http.Request) {
	id := r.URL.Query().Get("id")
	if id != "denz" && id != "lect" && id != "quiz" {
		http.Error(w, "Unsupported application", 400)
		return
	}
	packages.Lock()
	defer packages.Unlock()
	switch r.URL.Path {
	case "/apps/status":
		b, err := os.ReadFile(pkgFile(id))
		if os.IsNotExist(err) {
			fmt.Fprint(w, "Bundled edition")
			return
		}
		if err != nil {
			http.Error(w, "Cannot read package", 500)
			return
		}
		fmt.Fprintf(w, "Local package · SHA-256 %x", sha256.Sum256(b))
	case "/apps/restore":
		if err := os.Remove(pkgFile(id)); err != nil && !os.IsNotExist(err) {
			http.Error(w, "Close app and retry", 500)
			return
		}
		delete(active, id)
		fmt.Fprint(w, "Bundled edition restored")
	case "/apps/install":
		b, e := io.ReadAll(http.MaxBytesReader(w, r.Body, 64<<20))
		if e != nil || !matches(b, r.Header.Get("X-Digest")) {
			http.Error(w, "Package too large or SHA-256 mismatch", 400)
			return
		}
		z, e := packageReader(b, id)
		if e != nil {
			http.Error(w, e.Error(), 400)
			return
		}
		if write(pkgFile(id), b) != nil {
			http.Error(w, "Unable to store package", 500)
			return
		}
		active[id] = z
		fmt.Fprint(w, "Installed. Open the app from My library.")
	default:
		http.NotFound(w, r)
	}
}
func appFile(w http.ResponseWriter, r *http.Request, id, name string) bool {
	packages.Lock()
	defer packages.Unlock()
	z, ok := active[id]
	if !ok {
		if b, e := os.ReadFile(pkgFile(id)); e == nil {
			z, _ = packageReader(b, id)
		}
		active[id] = z
	}
	if z == nil {
		return false
	}
	data, err := fs.ReadFile(z, name)
	if err != nil {
		http.NotFound(w, r)
		return true
	}
	http.ServeContent(w, r, name, z.File[0].Modified, bytes.NewReader(data))
	return true
}
