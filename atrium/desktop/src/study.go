package main

import (
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"time"
)

const maxSource = 48 << 20

var allowed = regexp.MustCompile(`^(www\.)?(gutenberg\.org|vatican\.va|newadvent\.org|ccel\.org|papalencyclicals\.net|dbu\.edu|archive\.org|justus\.anglican\.org|sourcebooks\.fordham\.edu|en\.wikisource\.org|jcalepos146\.github\.io)$`)
var pg = regexp.MustCompile(`^/ebooks/([0-9]+)/?$`)

func permitted(u *url.URL) bool {
	return u.Scheme == "https" && u.User == nil && allowed.MatchString(strings.ToLower(u.Host))
}

type source struct {
	Title, Author, URL, Resolved, Rights, Tags, Year, Tradition, ID, Created, Edition, Kind string
	Raw                                                                                     []byte            `json:",omitempty"`
	Text                                                                                    string            `json:",omitempty"`
	Notes                                                                                   map[string]string `json:",omitempty"`
	Revision                                                                                int
}

var studyLock sync.Mutex

func study(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	fail := func(s string) { http.Error(w, s, 400) }
	send := func(v any) { json.NewEncoder(w).Encode(v) }
	action := strings.TrimPrefix(r.URL.Path, "/study/")
	var d source
	if json.NewDecoder(http.MaxBytesReader(w, r.Body, 112<<20)).Decode(&d) != nil {
		fail("Could not read request.")
		return
	}
	if action == "fetch" {
		u, err := url.Parse(strings.TrimSpace(d.URL))
		if err != nil || !permitted(u) {
			fail("Use a supported HTTPS source or import a saved HTML or text file.")
			return
		}
		if u.Hostname() == "archive.org" && !strings.HasSuffix(u.Path, ".txt") {
			fail("Use the item's plain text download, or choose a saved OCR text file.")
			return
		}
		if strings.HasSuffix(u.Host, "gutenberg.org") {
			if m := pg.FindStringSubmatch(u.Path); m != nil {
				u.Path = "/cache/epub/" + m[1] + "/pg" + m[1] + ".txt"
			}
		}
		c := http.Client{Timeout: 45 * time.Second, CheckRedirect: func(req *http.Request, via []*http.Request) error {
			if len(via) > 4 || !permitted(req.URL) {
				return http.ErrUseLastResponse
			}
			return nil
		}}
		req, err := http.NewRequestWithContext(r.Context(), "GET", u.String(), nil)
		if err != nil {
			fail("Invalid URL.")
			return
		}
		req.Header.Set("User-Agent", "AtriumDesktop/0.4 (personal reading copy)")
		res, err := c.Do(req)
		if err != nil {
			fail("Download failed. Try importing a saved copy.")
			return
		}
		defer res.Body.Close()
		kind := strings.ToLower(strings.Split(res.Header.Get("Content-Type"), ";")[0])
		if res.StatusCode != 200 || (kind != "text/html" && kind != "text/plain" && kind != "application/xhtml+xml") {
			fail("This address did not provide a public HTML or plain text document.")
			return
		}
		b, err := io.ReadAll(io.LimitReader(res.Body, maxSource+1))
		if err != nil || len(b) > maxSource {
			fail("Incomplete document or over 48 MiB.")
			return
		}
		send(source{Raw: b, Resolved: res.Request.URL.String(), Kind: kind})
		return
	}
	studyLock.Lock()
	defer studyLock.Unlock()
	dir := filepath.Join(dataDir, "study")
	if os.MkdirAll(dir, 0700) != nil {
		fail("Storage unavailable.")
		return
	}
	if action == "list" {
		list := []source{}
		files, err := os.ReadDir(dir)
		if err != nil {
			fail("Library unavailable.")
			return
		}
		for _, f := range files {
			if !strings.HasSuffix(f.Name(), ".json") {
				continue
			}
			var x source
			b, err := os.ReadFile(filepath.Join(dir, f.Name()))
			if err != nil || json.Unmarshal(b, &x) != nil {
				fail("A local record could not be read.")
				return
			}
			x.Raw = nil
			x.Text = ""
			x.Notes = nil
			list = append(list, x)
		}
		send(list)
		return
	}
	if action == "save" {
		if len(d.Raw) == 0 || len(d.Raw) > maxSource || strings.TrimSpace(d.Text) == "" || strings.TrimSpace(d.Title) == "" || strings.TrimSpace(d.Rights) == "" {
			fail("Include a source, title, rights note, and reading text.")
			return
		}
		d.ID = fmt.Sprintf("%x", sha256.Sum256(d.Raw))
	}
	if !hashname.MatchString(d.ID) {
		fail("Invalid record.")
		return
	}
	path := filepath.Join(dir, d.ID+".json")
	b, err := os.ReadFile(path)
	if action == "save" {
		if err == nil {
			var old source
			if json.Unmarshal(b, &old) != nil || old.Revision != d.Revision {
				fail("Already saved or edited elsewhere. Reopen the saved record first.")
				return
			}
			d.Created = old.Created
			d.Resolved = old.Resolved
			d.Kind = old.Kind
		} else if os.IsNotExist(err) {
			d.Created = time.Now().UTC().Format(time.RFC3339)
		} else {
			fail("Cannot read local record.")
			return
		}
		d.Revision++
		data, err := json.Marshal(d)
		if err != nil || write(path, data) != nil {
			fail("Local save failed.")
			return
		}
		send(map[string]any{"ID": d.ID, "Revision": d.Revision})
		return
	}
	if err != nil {
		fail("Record missing.")
		return
	}
	if action == "delete" {
		if os.Remove(path) != nil {
			fail("Could not remove record.")
			return
		}
		send(true)
		return
	}
	if action == "load" {
		var x source
		if json.Unmarshal(b, &x) != nil || !matches(x.Raw, d.ID) {
			fail("Original checksum mismatch.")
			return
		}
		w.Write(b)
		return
	}
	fail("Unknown action.")
}
