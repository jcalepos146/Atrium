package main

import (
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"mime"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"runtime"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

const address = "127.0.0.1:8711"
const home = "http://" + address
const pages = "https://jcalepos146.github.io/Atrium/"

var client = &http.Client{Timeout: 60 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
var filename = regexp.MustCompile(`^(data/)?texts/[A-Za-z0-9_.-]+\.txt$`)
var hashname = regexp.MustCompile(`^[0-9a-f]{64}$`)
var last atomic.Int64
var updating sync.Mutex
var dataDir string

type Edition struct {
	ID     string
	Rights struct{ Hosting string }
	Text   *struct{ Local, Path, Sha256 string }
}
type Catalog struct {
	Schema string
	Works  []struct {
		ID, Title string
		Editions  []Edition
	}
}

func parse(b []byte) (map[string]string, error) {
	var c Catalog
	invalid := errors.New("Invalid catalog. Kept existing library.")
	if json.Unmarshal(b, &c) != nil || c.Schema != "atrium-catalog/1" || len(c.Works) == 0 {
		return nil, invalid
	}
	m := map[string]string{}
	seen := map[string]bool{}
	for _, w := range c.Works {
		if w.ID == "" || w.Title == "" || seen[w.ID] {
			return nil, invalid
		}
		seen[w.ID] = true
		for _, e := range w.Editions {
			if e.ID == "" || seen[e.ID] {
				return nil, invalid
			}
			seen[e.ID] = true
			if e.Rights.Hosting != "hosted" {
				if e.Text != nil {
					return nil, invalid
				}
				continue
			}
			if e.Text == nil {
				return nil, invalid
			}
			t := e.Text
			p := t.Local
			if p == "" {
				p = t.Path
			}
			if !filename.MatchString(p) || !hashname.MatchString(t.Sha256) {
				return nil, invalid
			}
			m[t.Sha256] = p
		}
	}
	if len(m) == 0 || len(m) > 5000 {
		return nil, invalid
	}
	return m, nil
}
func get(path string, limit int64) ([]byte, error) {
	res, err := client.Get(pages + path)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	if res.StatusCode != 200 {
		return nil, fmt.Errorf("Pages returned %d for %s", res.StatusCode, path)
	}
	b, err := io.ReadAll(io.LimitReader(res.Body, limit+1))
	if err != nil || int64(len(b)) > limit {
		return nil, errors.New("Incomplete or oversized file")
	}
	return b, nil
}
func write(path string, b []byte) error {
	f, err := os.CreateTemp(filepath.Dir(path), "stage-*")
	if err != nil {
		return err
	}
	defer os.Remove(f.Name())
	_, err = f.Write(b)
	e := f.Close()
	if err != nil {
		return err
	}
	if e != nil {
		return e
	}
	return os.Rename(f.Name(), path)
}
func bundled(h string) string         { return filepath.Join("client", "books", h+".txt") }
func cached(h string) string          { return filepath.Join(dataDir, h+".txt") }
func matches(b []byte, h string) bool { return fmt.Sprintf("%x", sha256.Sum256(b)) == h }
func current() ([]byte, error) {
	if b, err := os.ReadFile(filepath.Join(dataDir, "catalog.json")); err == nil {
		if _, err := parse(b); err == nil {
			return b, nil
		}
	}
	return os.ReadFile("client/data/catalog.json")
}
func refresh() (int, error) {
	b, err := get("data/catalog.json", 12<<20)
	if err != nil {
		return 0, err
	}
	files, err := parse(b)
	if err != nil {
		return 0, err
	}
	n := 0
	var total int
	for h, p := range files {
		if buf, e := os.ReadFile(cached(h)); e == nil && matches(buf, h) {
			continue
		}
		if buf, e := os.ReadFile(bundled(h)); e == nil && matches(buf, h) {
			continue
		}
		buf, e := get(p, 32<<20)
		if e != nil {
			return n, e
		}
		total += len(buf)
		if !matches(buf, h) || total > 512<<20 {
			return n, errors.New("Download size or checksum failed")
		}
		if e = write(cached(h), buf); e != nil {
			return n, e
		}
		n++
	}
	return n, write(filepath.Join(dataDir, "catalog.json"), b)
}
func handler(w http.ResponseWriter, r *http.Request) {
	if r.Host != address {
		http.Error(w, "Invalid host", 403)
		return
	}
	w.Header().Set("Content-Security-Policy", "default-src 'self' data: blob: 'unsafe-inline' 'unsafe-eval'; frame-ancestors 'self'; object-src 'none'; base-uri 'self'")
	w.Header().Set("Referrer-Policy", "no-referrer")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Cache-Control", "no-store")
	path := r.URL.Path
	if r.Method == "POST" {
		if r.Header.Get("Origin") != home || r.Header.Get("X-Atrium") != "desktop" {
			http.Error(w, "Forbidden", 403)
			return
		}
		last.Store(time.Now().Unix())
		if strings.HasPrefix(path, "/apps/") {
			appManager(w, r)
			return
		}
		if strings.HasPrefix(path, "/study/") {
			study(w, r)
			return
		}
		if path == "/alive" {
			w.WriteHeader(204)
			return
		}
		if path != "/sync" && path != "/reset" {
			http.NotFound(w, r)
			return
		}
		if !updating.TryLock() {
			http.Error(w, "Sync in progress", 409)
			return
		}
		defer updating.Unlock()
		if path == "/reset" {
			err := os.Remove(filepath.Join(dataDir, "catalog.json"))
			if err != nil && !os.IsNotExist(err) {
				http.Error(w, err.Error(), 500)
				return
			}
			fmt.Fprint(w, "Bundled catalog restored.")
			return
		}
		n, err := refresh()
		if err != nil {
			http.Error(w, "Sync stopped. Previous catalog retained. "+err.Error(), 502)
			return
		}
		fmt.Fprintf(w, "GitHub Pages sync complete. %d new files.", n)
		return
	}
	if r.Method != "GET" && r.Method != "HEAD" {
		http.Error(w, "Invalid method", 405)
		return
	}
	if path == "/desktop-version" {
		fmt.Fprint(w, "AtriumDesktop/1")
		return
	}
	if path == "/data/catalog.json" {
		b, err := current()
		if err != nil {
			http.Error(w, "Missing catalog", 500)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		w.Write(b)
		return
	}
	if strings.HasPrefix(path, "/books/") {
		h := strings.TrimPrefix(path, "/books/")
		if !hashname.MatchString(h) {
			http.NotFound(w, r)
			return
		}
		for _, file := range []string{cached(h), bundled(h)} {
			if b, err := os.ReadFile(file); err == nil && matches(b, h) {
				w.Header().Set("Content-Type", "text/plain; charset=utf-8")
				w.Write(b)
				return
			}
		}
		http.Error(w, "Text missing or damaged. Run sync.", 404)
		return
	}
	folder := "client"
	appID := ""
	name := strings.TrimPrefix(path, "/")
	for id, dir := range map[string]string{"denz/": "projects/denzinger-main/dist", "lect/": "projects/LECTIONARIUM-main", "lect-original/": "projects/LECTIONARIUM-main", "quiz/": "projects/Definitive-Catholic-Theology-Quiz-main"} {
		if strings.HasPrefix(name, id) {
			folder = dir
			appID = strings.TrimSuffix(id, "/")
			if appID == "lect-original" {
				appID = "lect"
			}
			name = strings.TrimPrefix(name, id)
			break
		}
	}
	if name == "" || strings.HasSuffix(name, "/") {
		name += "index.html"
	}
	if !filepath.IsLocal(name) || strings.ContainsAny(name, "\\:") || strings.HasPrefix(name, ".") || strings.Contains(name, "/.") || strings.HasPrefix(name, "books/") {
		http.NotFound(w, r)
		return
	}
	if appID != "" && appFile(w, r, appID, name) {
		return
	}
	if appID == "lect" && !strings.HasPrefix(path, "/lect-original/") {
		if name == "service.js" {
			folder = "client/cantus"
		}
		if name == "index.html" {
			folder = "client/cantus"
			name = "classic.html"
		}
	}
	file := filepath.Join(folder, name)
	if info, e := os.Stat(file); e != nil || !info.Mode().IsRegular() {
		http.NotFound(w, r)
		return
	}
	http.ServeFile(w, r, file)
}
func launch() {
	for _, dir := range []string{"ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA"} {
		for _, browser := range []string{"Microsoft/Edge/Application/msedge.exe", "Google/Chrome/Application/chrome.exe"} {
			if os.Getenv(dir) == "" {
				continue
			}
			if exec.Command(filepath.Join(os.Getenv(dir), browser), "--app="+home+"/").Start() == nil {
				return
			}
		}
	}
	exec.Command("rundll32.exe", "url.dll,FileProtocolHandler", home+"/").Start()
}
func main() {
	exe, _ := os.Executable()
	os.Chdir(filepath.Dir(exe))
	base, err := os.UserConfigDir()
	if err != nil {
		panic(err)
	}
	dataDir = filepath.Join(base, "AtriumDesktop", "library")
	if err = os.MkdirAll(dataDir, 0700); err != nil {
		panic(err)
	}
	mime.AddExtensionType(".js", "text/javascript")
	mime.AddExtensionType(".mjs", "text/javascript")
	mime.AddExtensionType(".css", "text/css")
	mime.AddExtensionType(".webp", "image/webp")
	l, err := net.Listen("tcp", address)
	if err != nil {
		if runtime.GOOS == "windows" {
			probe := http.Client{Timeout: 2 * time.Second, CheckRedirect: client.CheckRedirect}
			if res, err := probe.Get(home + "/desktop-version"); err == nil {
				b, _ := io.ReadAll(io.LimitReader(res.Body, 64))
				res.Body.Close()
				if string(b) == "AtriumDesktop/1" {
					launch()
					return
				}
			}
			exec.Command("powershell.exe", "-NoProfile", "-Command", "(New-Object -ComObject WScript.Shell).Popup('Port 8711 is busy. Close the previous library server and retry.')").Run()
		}
		return
	}
	last.Store(time.Now().Unix())
	go func() {
		for range time.Tick(time.Minute) {
			if time.Now().Unix()-last.Load() > 600 && updating.TryLock() {
				l.Close()
				return
			}
		}
	}()
	if runtime.GOOS == "windows" {
		launch()
	}
	server := http.Server{Handler: http.HandlerFunc(handler), ReadHeaderTimeout: 5 * time.Second}
	server.Serve(l)
}
