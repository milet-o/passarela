#!/usr/bin/env python3
"""
Coletor de toadas e letras do Festival Folclórico de Parintins
(Boi Garantido e Boi Caprichoso).

Fontes:
  1. Vagalume (discografia e letras ~1989–2022)
  2. LRCLIB API (complementação 2023–2026 aberta e gratuita)

Usa apenas requests + stdlib. Cache em scraper_cache/parintins/vagalume/.
Saídas:
  - data/parintins/toadas.json (completo com letras)
  - data/parintins/toadas.js (metadados leves sem letras: window.PASSARELA_PARINTINS_TOADAS)
  - data/parintins/toadas_letras.json ({ id: letra })
"""

from __future__ import annotations

import datetime as dt
import html as html_lib
import json
import re
import threading
import time
import unicodedata
from collections import Counter
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any

import requests

BASE_DIR = Path(__file__).resolve().parent.parent.parent
CACHE_DIR = BASE_DIR / "scraper_cache" / "parintins" / "vagalume"
DATA_DIR = BASE_DIR / "data" / "parintins"
OUT_JSON = DATA_DIR / "toadas.json"
OUT_JS = DATA_DIR / "toadas.js"
OUT_LETRAS = DATA_DIR / "toadas_letras.json"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
    ),
    "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
}
LRCLIB_HEADERS = {"User-Agent": "PassarelaDados/1.0 (https://passareladados.vercel.app)"}
MAX_WORKERS = 6

STOPWORDS_PT = {
    "a", "à", "ao", "aos", "as", "às", "com", "como", "da", "das", "de", "dela",
    "dele", "deles", "delas", "do", "dos", "e", "é", "em", "entre", "era",
    "essa", "esse", "esta", "este", "eu", "foi", "há", "já", "lá", "lhe", "lhes",
    "mais", "mas", "me", "meu", "meus", "minha", "minhas", "na", "nas", "nem",
    "no", "nos", "nós", "nossa", "nosso", "nossos", "nossas", "num", "numa",
    "o", "os", "ou", "para", "pela", "pelas", "pelo", "pelos", "por", "pra",
    "pro", "que", "quem", "se", "sem", "ser", "seu", "seus", "só", "sob", "sobre",
    "sou", "sua", "suas", "são", "também", "te", "tem", "ter", "teu", "teus",
    "ti", "tua", "tuas", "tudo", "um", "uma", "umas", "uns", "vai", "vem", "você",
    "até", "cá", "dá", "dão", "ele", "eles", "ela", "elas", "isso", "isto",
    "muito", "muita", "onde", "quando", "qual", "porque", "pois", "então", "assim",
    "aqui", "ali", "aí", "ainda", "sempre", "nunca", "todo", "toda", "todos", "todas",
    "sim", "não", "seja", "fosse", "for", "meu", "seu", "teu", "oh", "ô", "ê", "ai",
}

SEMANTIC_AMAZON = {
    "floresta": ["floresta", "mata", "rio", "amazonas", "amazonia", "verde", "sol", "lua", "estrela", "chuva", "agua", "aguas", "selva", "arvore", "fauna", "flora", "natureza", "terra", "parintins", "ilha"],
    "indigena": ["indio", "indios", "indigena", "indigenas", "tribo", "tribos", "paje", "tuxaua", "aldeia", "cunha", "poranga", "ritual", "maraca", "flecha", "arco", "cocar", "taba", "tupi", "satere", "mawe", "warana", "guarana", "ancestral", "ancestrais"],
    "encantaria": ["lenda", "lendas", "encantado", "encantaria", "mito", "mitos", "magia", "misterio", "espirito", "espiritos", "cobra", "boto", "iara", "boitata", "mapinguari", "curupira", "tupa", "deus", "deuses", "sagrado", "sagrada"],
    "festa": ["festa", "galera", "danca", "dancar", "canta", "cantar", "canto", "toada", "toadas", "batucada", "marujada", "tambor", "tambores", "arena", "bumbodromo", "alegria", "vibracao", "emocao", "festeja", "evolucao"],
    "orgulho": ["garantido", "caprichoso", "vermelho", "azul", "coracao", "estrela", "baixa", "cidade", "alta", "campeao", "vitoria", "tradicao", "meu", "boi", "bumba", "touro", "negro", "branco", "povao", "perreche", "nacao"],
    "resistencia": ["luta", "resistencia", "povo", "liberdade", "forca", "guerreiro", "guerreira", "defende", "preserva", "preservacao", "clama", "grito", "sangue", "justica", "historia", "memoria", "sobrevive"],
}

_tl = threading.local()


def get_session() -> requests.Session:
    if not hasattr(_tl, "s"):
        s = requests.Session()
        s.headers.update(HEADERS)
        _tl.s = s
    return _tl.s


def strip_accents(s: str) -> str:
    return "".join(
        ch for ch in unicodedata.normalize("NFKD", str(s or "")) if not unicodedata.combining(ch)
    )


def slugify(s: str) -> str:
    t = strip_accents(s).lower()
    t = re.sub(r"[^a-z0-9]+", "-", t).strip("-")
    return re.sub(r"-{2,}", "-", t)


def fetch_cached(url: str, path: Path, retries: int = 3) -> str:
    if path.exists() and path.stat().st_size > 200:
        return path.read_text(encoding="utf-8", errors="replace")
    path.parent.mkdir(parents=True, exist_ok=True)
    for att in range(retries):
        try:
            r = get_session().get(url, timeout=20)
            if r.status_code == 404:
                return ""
            if r.status_code in (403, 429) or r.status_code >= 500:
                time.sleep(2.0 * (att + 1))
                continue
            r.raise_for_status()
            path.write_text(r.text, encoding="utf-8")
            return r.text
        except Exception:
            time.sleep(1.5 * (att + 1))
    return ""


def parse_vagalume_lyrics(page_html: str) -> tuple[str, str]:
    """Returns (title, lyrics)."""
    # Vagalume puts artist name in the first <h1> and song title in the second <h1>
    h1s = re.findall(r"<h1[^>]*>(.*?)</h1>", page_html, re.S | re.I)
    title = ""
    if len(h1s) >= 2:
        title = html_lib.unescape(re.sub(r"<[^>]+>", "", h1s[1])).strip()
    elif h1s:
        title = html_lib.unescape(re.sub(r"<[^>]+>", "", h1s[0])).strip()

    # Fallback to <title>Song - Artist - VAGALUME</title>
    if not title or strip_accents(title).lower() in {"boi garantido", "boi caprichoso"}:
        tm = re.search(r"<title[^>]*>(.*?)</title>", page_html, re.S | re.I)
        if tm:
            tt = html_lib.unescape(re.sub(r"<[^>]+>", "", tm.group(1))).strip()
            title = re.sub(r"\s*-\s*Boi\s+(?:Garantido|Caprichoso)\s*-\s*VAGALUME.*$", "", tt, flags=re.I).strip()

    # Fix mojibake if latin-1 was previously mis-decoded as utf-8
    if title and ("Ã" in title or "Â" in title):
        try:
            title = title.encode("latin-1").decode("utf-8")
        except Exception:
            pass

    lm = re.search(r'<div[^>]+id=["\']?lyrics["\']?[^>]*>(.*?)</div>', page_html, re.S | re.I)
    if not lm:
        return title, ""
    raw = lm.group(1)
    raw = re.sub(r"<br\s*/?>", "\n", raw, flags=re.I)
    raw = re.sub(r"</p\s*>", "\n\n", raw, flags=re.I)
    raw = re.sub(r"<[^>]+>", "", raw)
    raw = html_lib.unescape(raw).replace("\xa0", " ").replace("\r\n", "\n")
    if "Ã" in raw or "Â" in raw:
        try:
            raw = raw.encode("latin-1").decode("utf-8")
        except Exception:
            pass
    lines = [re.sub(r"[ \t]+", " ", ln).strip() for ln in raw.split("\n")]
    lyrics = re.sub(r"\n{3,}", "\n\n", "\n".join(lines)).strip()
    return title, lyrics


def detect_item_category(title: str, lyrics: str) -> str:
    txt = strip_accents(f"{title}").lower()
    if "cunha" in txt:
        return "cunha_poranga"
    if "paje" in txt or "ritual" in txt:
        return "paje_ritual"
    if "sinhazinha" in txt:
        return "sinhazinha"
    if "rainha" in txt:
        return "rainha_folclore"
    if "porta" in txt and "estandarte" in txt:
        return "porta_estandarte"
    if "lenda" in txt or "encant" in txt:
        return "lenda_amazonica"
    if "tribo" in txt or "tuxaua" in txt:
        return "tribos_tuxauas"
    if "galera" in txt or "bumbodromo" in txt:
        return "galera"
    if "evolucao" in txt or "vaqueir" in txt:
        return "evolucao_boi"
    if "figura tipica" in txt:
        return "figura_tipica"
    return "toada_geral"


def compute_lexical_metrics(lyrics: str) -> dict[str, Any]:
    tokens = re.findall(r"[a-zà-öø-ÿ]+", lyrics.lower())
    wc = len(tokens)
    vocab = len(set(tokens))
    rep = round(wc / vocab, 2) if vocab > 0 else 0.0
    content = [strip_accents(t) for t in tokens if t not in STOPWORDS_PT and len(t) >= 3]
    denom = max(1, len(content))
    campos = {}
    for field, kw_list in SEMANTIC_AMAZON.items():
        kw_set = set(kw_list)
        hits = sum(1 for t in content if t in kw_set)
        campos[field] = round((100.0 * hits) / denom, 2)
    return {
        "word_count": wc,
        "vocab_unico": vocab,
        "indice_repeticao": rep,
        "campos": campos,
    }


def scrape_vagalume_boi(boi: str, slug: str) -> tuple[list[dict[str, Any]], int]:
    """Returns (toadas_list, album_count)."""
    disc_url = f"https://www.vagalume.com.br/{slug}/discografia/"
    disc_html = fetch_cached(disc_url, CACHE_DIR / f"{slug}_discografia.html")
    album_links = sorted(
        set(
            re.findall(
                rf"(/{slug}/discografia/[a-z0-9-]+\.html)",
                disc_html,
                re.I,
            )
        )
    )

    # Map song path -> (album_title, year)
    song_meta: dict[str, tuple[str, int | None]] = {}

    def fetch_album(apath: str) -> tuple[str, int | None, list[str]]:
        afull = f"https://www.vagalume.com.br{apath}"
        aname = apath.split("/")[-1].replace(".html", "")
        ah = fetch_cached(afull, CACHE_DIR / f"albums_{slug}" / f"{aname}.html")
        if not ah:
            return aname, None, []
        hm = re.search(r"<h1[^>]*>(.*?)</h1>", ah, re.S | re.I)
        atitle = html_lib.unescape(re.sub(r"<[^>]+>", "", hm.group(1))).strip() if hm else aname
        # Year from album title or page metadata
        ym = re.search(r"\b(19[89]\d|20[0-2]\d)\b", atitle)
        if not ym:
            ym = re.search(r"class=[\"']?albumYear[\"']?[^>]*>.*?\b(19[89]\d|20[0-2]\d)\b", ah, re.S | re.I)
        if not ym:
            ym = re.search(r"\b(19[89]\d|20[0-2]\d)\b", ah[:12000])
        yr = int(ym.group(1)) if ym else None
        tracks = sorted(
            set(
                re.findall(
                    rf"(/{slug}/(?!discografia)[a-z0-9-]+\.html)",
                    ah,
                    re.I,
                )
            )
        )
        return atitle, yr, tracks

    if album_links:
        with ThreadPoolExecutor(max_workers=MAX_WORKERS) as ex:
            for atitle, yr, tracks in ex.map(fetch_album, album_links):
                for tr in tracks:
                    if tr not in song_meta or (song_meta[tr][1] is None and yr is not None):
                        song_meta[tr] = (atitle, yr)

    # Also grab discografia + main artist page songs (catches singles/unindexed tracks)
    for page_html in [disc_html, fetch_cached(f"https://www.vagalume.com.br/{slug}/", CACHE_DIR / f"{slug}_main.html")]:
        page_tracks = sorted(
            set(
                re.findall(
                    rf"(/{slug}/(?!discografia|fotos|videos|biografia|relacionados)[a-z0-9-]+\.html)",
                    page_html,
                    re.I,
                )
            )
        )
        for tr in page_tracks:
            if tr not in song_meta:
                song_meta[tr] = ("", None)

    print(f"  [{boi}] {len(album_links)} álbuns, {len(song_meta)} faixas descobertas no Vagalume.")

    toadas: list[dict[str, Any]] = []

    def dl_song(item: tuple[str, tuple[str, int | None]]) -> dict[str, Any] | None:
        spath, (atitle, yr) = item
        sfile = spath.split("/")[-1].replace(".html", "")
        sh = fetch_cached(f"https://www.vagalume.com.br{spath}", CACHE_DIR / f"songs_{slug}" / f"{sfile}.html")
        if not sh:
            return None
        title, lyrics = parse_vagalume_lyrics(sh)
        if not lyrics or len(lyrics) < 25:
            return None
        if not title:
            title = sfile.replace("-", " ").title()
        # Try extracting year from album or title if missing
        if yr is None:
            ym = re.search(r"\b(19[89]\d|20[0-2]\d)\b", f"{atitle} {title}")
            yr = int(ym.group(1)) if ym else None
        lex = compute_lexical_metrics(lyrics)
        return {
            "id": f"par:{boi}:{slugify(title)}-{yr or 'nd'}",
            "boi": boi,
            "ano": yr,
            "decade": (yr // 10) * 10 if yr else None,
            "album": atitle,
            "titulo": title,
            "categoria_item": detect_item_category(title, lyrics),
            "letra": lyrics,
            "source": "Vagalume",
            "source_url": f"https://www.vagalume.com.br{spath}",
            **lex,
        }

    done = 0
    with ThreadPoolExecutor(max_workers=MAX_WORKERS) as ex:
        futs = [ex.submit(dl_song, it) for it in song_meta.items()]
        for fut in as_completed(futs):
            done += 1
            res = fut.result()
            if res:
                toadas.append(res)
            if done % 150 == 0 or done == len(song_meta):
                print(f"    [{boi}] Vagalume progresso: {done}/{len(song_meta)} ({len(toadas)} com letra)")

    return toadas, len(album_links)


def fetch_lrclib_recent(boi: str, existing_keys: set[tuple[str, str]]) -> list[dict[str, Any]]:
    queries = (
        [
            "Boi Garantido 2023", "Boi Garantido 2024", "Boi Garantido 2025", "Boi Garantido 2026",
            "Garantido Por Toda a Vida", "Segredos do Coração Garantido", "Boi do Povo Boi do Povão",
        ]
        if boi == "garantido"
        else [
            "Boi Caprichoso 2022", "Boi Caprichoso 2023", "Boi Caprichoso 2024", "Boi Caprichoso 2025", "Boi Caprichoso 2026",
            "Brado do Povo Guerreiro", "Cultura O Triunfo do Povo", "É Tempo de Retomada Caprichoso",
            "Brinquedo Que Canta Seu Chão", "Patrick Araújo Caprichoso", "David Assayag Caprichoso",
            "Amazônia Nossa Luta em Poesia", "Touro Negro Caprichoso", "Caprichoso",
        ]
    )
    added: list[dict[str, Any]] = []
    for q in queries:
        try:
            r = requests.get("https://lrclib.net/api/search", params={"q": q}, headers=LRCLIB_HEADERS, timeout=20)
            if r.status_code != 200:
                continue
            items = r.json()
            for it in items:
                lyrics = (it.get("plainLyrics") or "").strip()
                if len(lyrics) < 40:
                    continue
                artist = (it.get("artistName") or "").lower()
                track = (it.get("trackName") or "").strip()
                album = (it.get("albumName") or "").strip()
                if boi not in artist and boi not in album.lower() and boi not in track.lower():
                    continue
                norm_title = slugify(track)
                if not norm_title or (boi, norm_title) in existing_keys:
                    continue
                existing_keys.add((boi, norm_title))
                ym = re.search(r"\b(19[89]\d|20[0-2]\d)\b", f"{album} {track} {q}")
                yr = int(ym.group(1)) if ym else None
                lex = compute_lexical_metrics(lyrics)
                added.append({
                    "id": f"par:{boi}:{norm_title}-{yr or 'nd'}-lrc",
                    "boi": boi,
                    "ano": yr,
                    "decade": (yr // 10) * 10 if yr else None,
                    "album": album,
                    "titulo": track,
                    "categoria_item": detect_item_category(track, lyrics),
                    "letra": lyrics,
                    "source": "LRCLIB",
                    "source_url": f"https://lrclib.net/api/get/{it.get('id', '')}",
                    **lex,
                })
            time.sleep(0.2)
        except Exception:
            continue
    return added


def scrape_letras_com_br(boi: str, slug: str, existing_keys: set[tuple[str, str]]) -> list[dict[str, Any]]:
    """Scrapes toadas & lyrics from letras.com.br/<slug> (great coverage for Caprichoso & Garantido)."""
    idx_url = f"https://www.letras.com.br/{slug}"
    idx_html = fetch_cached(idx_url, CACHE_DIR / f"letras_{slug}_main.html")
    if not idx_html:
        return []
    links = sorted(
        set(
            re.findall(
                rf"(https://www\.letras\.com\.br/{slug}/[a-z0-9-]+)",
                idx_html,
                re.I,
            )
        )
    )
    # Also handle relative links
    rel_links = sorted(
        set(
            re.findall(
                rf'href=["\'](/{slug}/[a-z0-9-]+)["\']',
                idx_html,
                re.I,
            )
        )
    )
    all_urls = sorted(set(links + [f"https://www.letras.com.br{u}" for u in rel_links]))
    all_urls = [u for u in all_urls if not any(x in u.lower() for x in ["/discografia", "/fotos", "/videos", "/biografia", "/albuns", "/traducoes"])]
    print(f"  [{boi}] letras.com.br: {len(all_urls)} faixas descobertas.")

    out: list[dict[str, Any]] = []

    def dl(url: str) -> dict[str, Any] | None:
        sfile = url.rstrip("/").split("/")[-1]
        if (boi, sfile) in existing_keys:
            return None
        sh = fetch_cached(url, CACHE_DIR / f"letras_{slug}" / f"{sfile}.html")
        if not sh:
            return None
        # Title: second <h1>
        h1s = re.findall(r"<h1[^>]*>(.*?)</h1>", sh, re.S | re.I)
        title = ""
        if len(h1s) >= 2:
            title = html_lib.unescape(re.sub(r"<[^>]+>", "", h1s[1])).strip()
        elif h1s:
            title = html_lib.unescape(re.sub(r"<[^>]+>", "", h1s[0])).strip()
        if not title:
            title = sfile.replace("-", " ").title()
        # Lyrics: prefer <section class="lyrics-section">...</section> (handles <br>, <p>, <div>)
        sec_m = re.search(r'<section[^>]*class=["\'][^"\']*lyrics-section[^"\']*["\'][^>]*>(.*?)</section>', sh, re.S | re.I)
        if sec_m:
            raw = sec_m.group(1)
        else:
            ps = re.findall(r"<p[^>]*>(.*?)</p>", sh, re.S | re.I)
            lyric_candidates = [p for p in ps if "<br" in p.lower() and "adsense" not in p.lower() and "button" not in p.lower() and "video-player" not in p.lower()]
            if not lyric_candidates:
                return None
            raw = "\n\n".join(lyric_candidates)
        raw = re.sub(r"<script[^>]*>.*?</script>", "", raw, flags=re.S | re.I)
        raw = re.sub(r"<style[^>]*>.*?</style>", "", raw, flags=re.S | re.I)
        raw = re.sub(r"<br\s*/?>", "\n", raw, flags=re.I)
        raw = re.sub(r"</p\s*>", "\n\n", raw, flags=re.I)
        raw = re.sub(r"<[^>]+>", "", raw)
        raw = html_lib.unescape(raw).replace("\xa0", " ").replace("\r\n", "\n").replace("\r", "\n")
        lines = [re.sub(r"[ \t]+", " ", ln).strip() for ln in raw.split("\n")]
        lyrics = re.sub(r"\n{3,}", "\n\n", "\n".join(lines)).strip()
        if len(lyrics) < 40:
            return None
        # Composers from <div class="... lyrics-comp">Composição: <span class="names">...</span>
        compositores = ""
        comp_m = re.search(r'class=["\'][^"\']*lyrics-comp[^"\']*["\'][^>]*>.*?class=["\']names["\'][^>]*>(.*?)</span>', sh, re.S | re.I)
        if comp_m:
            compositores = html_lib.unescape(re.sub(r"<[^>]+>", "", comp_m.group(1))).strip()
            compositores = re.sub(r"\s+", " ", compositores)
        # Try extracting year from title/album
        ym = re.search(r"\b(19[89]\d|20[0-2]\d)\b", title)
        yr = int(ym.group(1)) if ym else None
        lex = compute_lexical_metrics(lyrics)
        return {
            "id": f"par:{boi}:{slugify(title)}-{yr or 'nd'}",
            "boi": boi,
            "ano": yr,
            "decade": (yr // 10) * 10 if yr else None,
            "album": "",
            "titulo": title,
            "compositores": compositores,
            "categoria_item": detect_item_category(title, lyrics),
            "letra": lyrics,
            "source": "Letras.com.br",
            "source_url": url,
            **lex,
        }

    done = 0
    with ThreadPoolExecutor(max_workers=MAX_WORKERS) as ex:
        futs = [ex.submit(dl, u) for u in all_urls]
        for fut in as_completed(futs):
            done += 1
            res = fut.result()
            if res:
                out.append(res)
            if done % 150 == 0 or done == len(all_urls):
                print(f"    [{boi}] letras.com.br progresso: {done}/{len(all_urls)} ({len(out)} novas com letra)")
    return out


def main() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    CACHE_DIR.mkdir(parents=True, exist_ok=True)

    print("[1/4] Coletando toadas do Vagalume (Garantido) ...")
    t_gar, alb_gar = scrape_vagalume_boi("garantido", "boi-garantido")
    t_cap, alb_cap = scrape_vagalume_boi("caprichoso", "boi-caprichoso")

    # Deduplicate by (boi, slugify(titulo))
    dedup: dict[tuple[str, str], dict[str, Any]] = {}
    for t in t_gar + t_cap:
        key = (t["boi"], slugify(t["titulo"]))
        if key not in dedup or (dedup[key]["ano"] is None and t["ano"] is not None):
            dedup[key] = t

    print("[2/4] Coletando Caprichoso + lacunas Garantido via letras.com.br ...")
    existing_keys = set(dedup.keys())
    lcb_cap = scrape_letras_com_br("caprichoso", "boi-caprichoso", existing_keys)
    for t in lcb_cap:
        k = (t["boi"], slugify(t["titulo"]))
        if k not in dedup:
            dedup[k] = t
    existing_keys = set(dedup.keys())
    lcb_gar = scrape_letras_com_br("garantido", "boi-garantido", existing_keys)
    for t in lcb_gar:
        k = (t["boi"], slugify(t["titulo"]))
        if k not in dedup:
            dedup[k] = t

    print("[3/4] Complementando toadas recentes (2023–2026) via LRCLIB API ...")
    existing_keys = set(dedup.keys())
    lrc_gar = fetch_lrclib_recent("garantido", existing_keys)
    lrc_cap = fetch_lrclib_recent("caprichoso", existing_keys)
    print(f"  -> LRCLIB adicionou: Garantido=+{len(lrc_gar)}, Caprichoso=+{len(lrc_cap)}")

    all_toadas = list(dedup.values()) + lrc_gar + lrc_cap
    # Ensure unique IDs
    seen_ids: dict[str, int] = {}
    for t in all_toadas:
        bid = t["id"]
        if bid not in seen_ids:
            seen_ids[bid] = 1
        else:
            seen_ids[bid] += 1
            t["id"] = f"{bid}-{seen_ids[bid]}"

    all_toadas.sort(key=lambda x: (x["boi"], x["ano"] or 9999, x["titulo"].lower()))

    by_boi = Counter(t["boi"] for t in all_toadas)
    by_src = Counter(t["source"] for t in all_toadas)
    with_yr = sum(1 for t in all_toadas if t["ano"] is not None)
    meta = {
        "generated_at": dt.datetime.now(dt.timezone.utc).isoformat(),
        "total_toadas": len(all_toadas),
        "por_boi": dict(by_boi),
        "por_fonte": dict(by_src),
        "albuns_vagalume": {"garantido": alb_gar, "caprichoso": alb_cap},
        "com_ano": with_yr,
    }

    OUT_JSON.write_text(json.dumps({"meta": meta, "toadas": all_toadas}, ensure_ascii=False, indent=2), encoding="utf-8")

    # Lightweight JS (metadata only) + separate lyrics JSON
    slim = [{k: v for k, v in t.items() if k != "letra"} for t in all_toadas]
    letras_map = {t["id"]: t["letra"] for t in all_toadas}
    OUT_JS.write_text("window.PASSARELA_PARINTINS_TOADAS = " + json.dumps({"meta": meta, "toadas": slim}, ensure_ascii=False, separators=(",", ":")) + ";", encoding="utf-8")
    OUT_LETRAS.write_text(json.dumps(letras_map, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    print(f"\n[3/3] CONCLUÍDO! {len(all_toadas)} toadas salvas em {OUT_JSON}")
    print(f"  Por boi: {dict(by_boi)} | Por fonte: {dict(by_src)} | Com ano identificado: {with_yr}")


if __name__ == "__main__":
    main()
