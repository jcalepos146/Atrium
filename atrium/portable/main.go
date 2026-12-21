// Atrium serves a packaged public site at a stable, loopback-only origin.
package main

import (
	"errors"
	"flag"
	"fmt"
	"log"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path"
	"path/filepath"
	"runtime"
	"strings"
	"time"
)

const addr = "127.0.0.1:8765"
const home = "http://" + addr + "/"

func openSite(dir string) (*os.Root, error) {
	info, err := os.Lstat(dir)
	if err != nil {
		return nil, err
	}
	if !info.IsDir() || info.Mode()&os.ModeSymlink != 0 {
		return nil, errors.New("expected a regular site directory")
	}
	root, err := os.OpenRoot(dir)
	if err != nil {
		return nil, err
	}
	for _, name := range []string{"index.html", "data/catalog.json"} {
		info, err := root.Stat(name)
		if err != nil || !info.Mode().IsRegular() || info.Size() == 0 {
			root.Close()
			return nil, fmt.Errorf("missing or empty site/%s; extract the complete public package", name)
		}
	}
	return root, nil
}

// Keep directory listings disabled. os.Root confines file access even through links.
func handler(root *os.Root) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != addr {
			http.Error(w, "Local host required", http.StatusForbidden)
			return
		}
		if r.Method != "GET" && r.Method != "HEAD" {
			w.Header().Set("Allow", "GET, HEAD")
			http.Error(w, "Read only", http.StatusMethodNotAllowed)
			return
		}
		name := strings.TrimPrefix(r.URL.Path, "/")
		if name == "" || strings.HasSuffix(name, "/") {
			name += "index.html"
		}
		if strings.ContainsAny(name, "\\:") || path.Clean(name) != name || strings.HasPrefix(name, "/") {
			http.NotFound(w, r)
			return
		}
		f, err := root.Open(name)
		if err != nil {
			http.NotFound(w, r)
			return
		}
		defer f.Close()
		info, err := f.Stat()
		if err != nil {
			http.NotFound(w, r)
			return
		}
		if info.IsDir() {
			http.Redirect(w, r, r.URL.EscapedPath()+"/", http.StatusMovedPermanently)
			return
		}
		if !info.Mode().IsRegular() {
			http.NotFound(w, r)
			return
		}
		// Windows MIME registry entries for JS modules vary between installations.
		switch strings.ToLower(path.Ext(name)) {
		case ".js", ".mjs":
			w.Header().Set("Content-Type", "text/javascript; charset=utf-8")
		case ".css":
			w.Header().Set("Content-Type", "text/css; charset=utf-8")
		case ".wasm":
			w.Header().Set("Content-Type", "application/wasm")
		}
		w.Header().Set("Cache-Control", "no-cache")
		w.Header().Set("Cross-Origin-Resource-Policy", "same-origin")
		http.ServeContent(w, r, name, info.ModTime(), f)
	})
}

func openBrowser() error {
	var cmd *exec.Cmd
	switch runtime.GOOS {
	case "windows":
		cmd = exec.Command("rundll32.exe", "url.dll,FileProtocolHandler", home)
	case "darwin":
		cmd = exec.Command("open", home)
	default:
		cmd = exec.Command("xdg-open", home)
	}
	if err := cmd.Start(); err != nil {
		return err
	}
	go func() { _ = cmd.Wait() }()
	return nil
}

func run(args []string) error {
	if len(args) > 0 && args[0] == "launch" {
		args = args[1:]
	}
	flags := flag.NewFlagSet("Atrium [launch]", flag.ContinueOnError)
	quiet := flags.Bool("no-browser", false, "serve without opening the browser")
	if err := flags.Parse(args); err != nil {
		return err
	}
	if flags.NArg() != 0 {
		return errors.New("usage: Atrium [launch] [--no-browser]")
	}
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	root, err := openSite(filepath.Join(filepath.Dir(exe), "site"))
	if err != nil {
		return err
	}
	defer root.Close()
	listener, err := net.Listen("tcp4", addr)
	if err != nil {
		return fmt.Errorf("cannot start Atrium at %s (check for another instance): %w", home, err)
	}
	defer listener.Close()
	fmt.Printf("Atrium is available at %s\nPress Ctrl+C to stop.\n", home)
	if !*quiet {
		go func() {
			if err := openBrowser(); err != nil {
				log.Printf("Open %s manually: %v", home, err)
			}
		}()
	}
	server := &http.Server{Handler: handler(root), ReadHeaderTimeout: 5 * time.Second, IdleTimeout: 60 * time.Second}
	return server.Serve(listener)
}

func main() {
	if err := run(os.Args[1:]); err != nil && !errors.Is(err, flag.ErrHelp) {
		log.Fatal(err)
	}
}
