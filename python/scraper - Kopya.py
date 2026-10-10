import argparse
import requests
import json
import logging
import sys
import os
import re
import io
import time
import sqlite3
import hashlib
import threading
import concurrent.futures
from bs4 import BeautifulSoup
from urllib.parse import urljoin, urlparse, urlsplit
from PIL import Image, ImageFile
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

ImageFile.LOAD_TRUNCATED_IMAGES = True

logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
logger = logging.getLogger(__name__)

SUPPORTED_FORMATS = {'jpg', 'jpeg', 'png', 'webp', 'avif', 'gif', 'bmp'}

# Streaming / NDJSON progress events
STREAM_ENABLED = False
STREAM_LOCK = threading.Lock()


def set_stream_enabled(enabled):
    global STREAM_ENABLED
    STREAM_ENABLED = enabled


def stream_event(event_type, **kwargs):
    if not STREAM_ENABLED:
        return
    event = {'event': event_type}
    event.update(kwargs)
    with STREAM_LOCK:
        print(json.dumps(event, ensure_ascii=False), flush=True)

ASPECT_PRESETS = {
    'square': (1, 1),
    'portrait': (3, 4),
    'landscape': (4, 3),
    'widescreen': (16, 9),
    'tv': (4, 3),
}


def split_combined_args(argv):
    """
    Accept arguments that were accidentally passed as a single token,
    e.g. '--formats jpg' -> ['--formats', 'jpg'].
    """
    result = []
    for arg in argv:
        if arg.startswith('--') and ' ' in arg:
            flag, value = arg.split(' ', 1)
            result.append(flag)
            if value:
                result.append(value)
        else:
            result.append(arg)
    return result


def parse_args():
    parser = argparse.ArgumentParser(description="Extract, filter and download images from a webpage.")
    parser.add_argument("url", nargs="?", help="Target URL to scan for images. Required unless --urls_file is given.")
    parser.add_argument("--urls_file", help="Text file or JSON file with one URL per line / array of URLs (for batch scanning).")
    parser.add_argument("--urls_json", help="JSON string containing a list of URLs to scan.")
    parser.add_argument("--download", help="Directory to download valid images into.")
    parser.add_argument("--download_list", help="Text file or JSON file with direct image URLs to download (one per line / array).")

    parser.add_argument("--min_width", "--width", type=int, dest='min_width', default=500, help="Minimum image width to include. --width is an alias.")
    parser.add_argument("--min_height", "--height", type=int, dest='min_height', default=0, help="Minimum image height to include. --height is an alias.")
    parser.add_argument("--min_area", type=int, default=0, help="Minimum image area (width*height) to include.")
    parser.add_argument("--max_bytes", type=int, default=1000000, help="Max bytes to download per image.")
    parser.add_argument("--aspect_ratio", help="Aspect ratio filter: '16:9', '4:3', 'square', 'portrait', 'landscape'.")
    parser.add_argument("--aspect_tolerance", type=float, default=0.05, help="Tolerance for aspect ratio matching (default 0.05).")
    parser.add_argument("--formats", help="Comma-separated format whitelist, e.g. 'jpg,png,webp,avif'.")
    parser.add_argument("--include_duplicates", action="store_true", help="Do not deduplicate by URL (allow duplicates).")

    parser.add_argument("--url_filter", help="Regex pattern; only image URLs matching this pattern are kept.")

    parser.add_argument("--extract_exif", action="store_true", help="Extract EXIF, dominant color and average color metadata.")
    parser.add_argument("--phash", action="store_true", help="Compute perceptual hash (pHash) and SHA-1 for each image.")
    parser.add_argument("--phash_threshold", type=int, default=5, help="Hamming distance threshold for pHash dedup (default 5).")

    parser.add_argument("--cache_dir", help="Directory for SQLite HTTP cache (ETag/Last-Modified based).")

    parser.add_argument("--resize", help="Resize images before saving. Format: WxH, Wx, xH (e.g. 800x600, 800x, x600).")
    parser.add_argument("--resize_mode", choices=['contain', 'cover', 'stretch'], default='contain', help="Resize mode: contain/cover/stretch. Default: contain.")
    parser.add_argument("--resize_crop", choices=['center', 'top', 'bottom', 'left', 'right'], default='center', help="Crop anchor for cover mode. Default: center.")

    parser.add_argument("--convert_webp", action="store_true", help="Convert downloaded images to WebP format.")
    parser.add_argument("--webp_quality", type=int, default=85, help="WebP quality (0-100). Default: 85.")

    parser.add_argument("--sort_by", choices=['width', 'height', 'area', 'bytes', 'format'], help="Sort successful results by field.")
    parser.add_argument("--sort_order", choices=['asc', 'desc'], default='desc', help="Sort order: asc/desc. Default: desc.")
    parser.add_argument("--source_types", help="Comma-separated source type whitelist. Only matching source types are kept.")
    parser.add_argument("--exclude_source_types", help="Comma-separated source types to exclude.")

    parser.add_argument("--scroll_step", type=int, default=300, help="Browser scroll distance in pixels per step. Default: 300.")
    parser.add_argument("--scroll_max", type=int, default=20, help="Maximum browser scroll steps. Default: 20.")
    parser.add_argument("--scroll_delay", type=int, default=100, help="Wait ms between browser scroll steps. Default: 100.")

    parser.add_argument("--retries", type=int, default=3, help="Number of retries for failed image downloads. Default: 3.")
    parser.add_argument("--skip_existing_sha1", action="store_true", help="Skip downloading images whose SHA1 already exists in the download directory.")

    parser.add_argument("--classify", action="store_true", help="Add heuristic labels (logo, banner, product, thumbnail, icon, background, photo).")
    parser.add_argument("--stream", action="store_true", help="Emit NDJSON progress events to stdout instead of a single final JSON at the end.")

    parser.add_argument("--type_img", action="store_true", help="Include <img> tag images.")
    parser.add_argument("--a_href", action="store_true", help="Include <a href='...'> images.")
    parser.add_argument("--a_data_fancybox", action="store_true", help="Include <a data-fancybox> images.")
    parser.add_argument("--a_data_image", action="store_true", help="Include <a data-image> images.")
    parser.add_argument("--background_url", "--background", action="store_true", dest='background_url', help="Include inline background-image styles. --background is an alias.")
    parser.add_argument("--og_meta", action="store_true", help="Include og:image / twitter:image meta tags.")
    parser.add_argument("--video_poster", action="store_true", help="Include <video poster='...'> images.")
    parser.add_argument("--browser", action="store_true", help="Use Playwright headless browser to render dynamic JavaScript pages.")
    return parser.parse_args(split_combined_args(sys.argv[1:]))


def create_session():
    session = requests.Session()
    retry_strategy = Retry(
        total=3,
        status_forcelist=[429, 500, 502, 503, 504],
        allowed_methods=["GET"]
    )
    adapter = HTTPAdapter(max_retries=retry_strategy)
    session.mount("http://", adapter)
    session.mount("https://", adapter)
    session.headers.update({
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    })
    return session


class HttpCache:
    def __init__(self, cache_dir):
        os.makedirs(cache_dir, exist_ok=True)
        self.db_path = os.path.join(cache_dir, 'scraper_cache.sqlite')
        conn = sqlite3.connect(self.db_path)
        conn.execute("""
            CREATE TABLE IF NOT EXISTS responses (
                url TEXT PRIMARY KEY,
                etag TEXT,
                last_modified TEXT,
                content BLOB,
                content_type TEXT,
                status INTEGER,
                fetched_at REAL
            )
        """)
        conn.commit()
        conn.close()
        self._local = threading.local()

    def _conn(self):
        if not hasattr(self._local, 'conn') or self._local.conn is None:
            self._local.conn = sqlite3.connect(self.db_path, timeout=30)
        return self._local.conn

    def get(self, url):
        cur = self._conn().execute("SELECT etag, last_modified, content, content_type, status FROM responses WHERE url=?", (url,))
        row = cur.fetchone()
        if not row:
            return None
        return {'etag': row[0], 'last_modified': row[1], 'content': row[2],
                'content_type': row[3], 'status': row[4]}

    def put(self, url, etag, last_modified, content, content_type, status, fetched_at):
        self._conn().execute("""
            INSERT OR REPLACE INTO responses (url, etag, last_modified, content, content_type, status, fetched_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """, (url, etag, last_modified, content, content_type, status, fetched_at))
        self._conn().commit()

    def cached_get(self, url, session, timeout=15):
        cached = self.get(url)
        headers = {}
        if cached:
            if cached.get('etag'):
                headers['If-None-Match'] = cached['etag']
            if cached.get('last_modified'):
                headers['If-Modified-Since'] = cached['last_modified']
        try:
            r = session.get(url, headers=headers, timeout=timeout)
        except requests.RequestException:
            if cached:
                return cached['content'], cached.get('content_type', '')
            raise
        if r.status_code == 304 and cached:
            return cached['content'], cached.get('content_type', '')
        if r.status_code == 200:
            self.put(
                url,
                r.headers.get('ETag'),
                r.headers.get('Last-Modified'),
                r.content,
                r.headers.get('Content-Type', ''),
                r.status_code,
                r.elapsed.total_seconds(),
            )
            return r.content, r.headers.get('Content-Type', '')
        if cached:
            return cached['content'], cached.get('content_type', '')
        r.raise_for_status()
        return None, ''


def is_valid_image_url(url_str, allowed_formats=None):
    parsed = urlparse(url_str.lower())
    path = parsed.path
    ext = None
    if '.' in path.split('/')[-1]:
        ext = path.split('.')[-1]
    valid_ext = ext in SUPPORTED_FORMATS if ext else False
    valid_query = 'image' in parsed.query
    if not valid_ext and not valid_query:
        return False
    if allowed_formats:
        if ext and ext not in allowed_formats:
            return False
    return True


def normalize_url(src, base_url):
    try:
        if not src:
            return None
        src = src.strip()
        if src.startswith('//'):
            return 'https:' + src
        if src.startswith('data:'):
            return None
        return urljoin(base_url, src)
    except Exception:
        return None


def parse_aspect_ratio(spec):
    if spec in ASPECT_PRESETS:
        return ASPECT_PRESETS[spec]
    if ':' in spec:
        try:
            w, h = spec.split(':')
            return (float(w), float(h))
        except ValueError:
            return None
    return None


def aspect_matches(width, height, target_ratio, tolerance):
    if not target_ratio or not width or not height or height == 0:
        return False
    actual = width / height
    target = target_ratio[0] / target_ratio[1]
    return abs(actual - target) <= tolerance


def compute_phash(image):
    try:
        from imagehash import phash
        return str(phash(image))
    except ImportError:
        small = image.convert('L').resize((8, 8), Image.LANCZOS)
        pixels = list(small.getdata())
        avg = sum(pixels) / len(pixels)
        bits = ''.join('1' if p > avg else '0' for p in pixels)
        return format(int(bits, 2), '016x')


def phash_distance(hash_a, hash_b):
    if not hash_a or not hash_b:
        return None
    try:
        from imagehash import hex_to_hash
        return hex_to_hash(hash_a) - hex_to_hash(hash_b)
    except ImportError:
        ia = int(hash_a, 16)
        ib = int(hash_b, 16)
        return bin(ia ^ ib).count('1')


def rgb_to_hex(r, g, b):
    try:
        return f'#{int(r):02x}{int(g):02x}{int(b):02x}'
    except Exception:
        return None


def dominant_color(image, n=3):
    try:
        small = image.convert('RGB').resize((64, 64), Image.LANCZOS)
        colors = small.getcolors(64 * 64)
        if not colors:
            return []
        colors.sort(key=lambda c: c[0], reverse=True)
        result = []
        for c in colors[:n]:
            r, g, b = c[1]
            result.append({'r': r, 'g': g, 'b': b, 'hex': rgb_to_hex(r, g, b), 'count': c[0]})
        return result
    except Exception:
        return []


def average_color(image):
    try:
        small = image.convert('RGB').resize((1, 1), Image.LANCZOS)
        r, g, b = small.getpixel((0, 0))
        return {'r': r, 'g': g, 'b': b, 'hex': rgb_to_hex(r, g, b)}
    except Exception:
        return None


def extract_exif(image):
    try:
        exif_data = image._getexif()
    except Exception:
        exif_data = None
    if not exif_data:
        return {}
    from PIL.ExifTags import TAGS, GPSTAGS
    parsed = {}
    gps_info = {}
    for tag_id, value in exif_data.items():
        tag = TAGS.get(tag_id, tag_id)
        if tag == 'GPSInfo':
            for k, v in value.items():
                gps_tag = GPSTAGS.get(k, k)
                gps_info[gps_tag] = v
            parsed['GPSInfo'] = gps_info
        else:
            if isinstance(value, bytes):
                continue
            parsed[tag] = str(value)
    return parsed


def parse_resize(spec):
    if not spec:
        return None, None
    spec = spec.strip().lower()
    match = re.match(r'^(\d+)?x(\d+)?$', spec)
    if not match:
        return None, None
    w, h = match.groups()
    return (int(w) if w else None, int(h) if h else None)


def resize_image(img, target_w, target_h, mode='contain', crop='center'):
    if not target_w and not target_h:
        return img
    orig_w, orig_h = img.size
    if not target_w:
        target_w = max(1, int(target_h * orig_w / orig_h))
    if not target_h:
        target_h = max(1, int(target_w * orig_h / orig_w))

    if mode == 'stretch':
        return img.resize((target_w, target_h), Image.LANCZOS)

    if mode == 'cover':
        ratio = max(target_w / orig_w, target_h / orig_h)
        new_w = max(1, int(orig_w * ratio))
        new_h = max(1, int(orig_h * ratio))
        resized = img.resize((new_w, new_h), Image.LANCZOS)
        left = max(0, (new_w - target_w) // 2)
        top = max(0, (new_h - target_h) // 2)
        if crop == 'top':
            top = 0
        elif crop == 'bottom':
            top = max(0, new_h - target_h)
        elif crop == 'left':
            left = 0
        elif crop == 'right':
            left = max(0, new_w - target_w)
        return resized.crop((left, top, left + target_w, top + target_h))

    # contain
    ratio = min(target_w / orig_w, target_h / orig_h)
    new_w = max(1, int(orig_w * ratio))
    new_h = max(1, int(orig_h * ratio))
    return img.resize((new_w, new_h), Image.LANCZOS)


def save_image_to_bytes(img, fmt='JPEG', quality=95):
    buf = io.BytesIO()
    if fmt == 'JPEG' and img.mode in ('RGBA', 'P', 'LA'):
        img = img.convert('RGB')
    try:
        img.save(buf, format=fmt, quality=quality)
    except Exception:
        # Fallback to JPEG if the requested format fails
        if fmt != 'JPEG':
            rgb_img = img.convert('RGB') if img.mode != 'RGB' else img
            buf = io.BytesIO()
            rgb_img.save(buf, format='JPEG', quality=quality)
        else:
            raise
    return buf.getvalue()


def process_image(img, convert_webp=False, webp_quality=85, resize_spec=None, resize_mode='contain', resize_crop='center'):
    """Apply resize and/or WebP conversion. Returns (bytes, ext)."""
    if resize_spec:
        target_w, target_h = parse_resize(resize_spec)
        if target_w or target_h:
            img = resize_image(img, target_w, target_h, resize_mode, resize_crop)

    if convert_webp:
        fmt = 'WEBP'
        ext = 'webp'
        quality = webp_quality
    else:
        fmt = img.format
        if not fmt or fmt.upper() not in ('JPEG', 'PNG', 'WEBP', 'GIF', 'BMP', 'TIFF'):
            fmt = 'PNG' if img.mode in ('RGBA', 'P', 'LA') else 'JPEG'
        ext = fmt.lower()
        if ext == 'jpeg':
            ext = 'jpg'
        quality = 95

    content = save_image_to_bytes(img, fmt, quality)
    return content, ext, img


def format_from_url(url):
    parsed = urlparse(url.lower())
    path = parsed.path
    if '.' in path.split('/')[-1]:
        ext = path.split('.')[-1]
        if ext == 'jpeg':
            ext = 'jpg'
        return ext
    return None


def classify_image(img, width, height, url, source_type):
    """Heuristic image classification."""
    labels = []
    url_lower = url.lower()
    name = os.path.basename(urlparse(url_lower).path)

    if source_type == 'background':
        labels.append('background')

    if 'logo' in name:
        labels.append('logo')
    if 'banner' in name or 'slide' in name or 'hero' in name:
        labels.append('banner')
    if 'product' in url_lower or 'urun' in url_lower or 'item' in url_lower:
        labels.append('product')

    aspect = width / height if height else 0
    area = width * height

    if width <= 50 and height <= 50:
        labels.append('icon')
    elif width <= 200 and height <= 200 and abs(width - height) <= 50:
        labels.append('thumbnail')

    if not labels:
        if aspect >= 3 or (width > 1000 and height < 200):
            labels.append('banner')
        elif height <= 80 and width <= 400:
            labels.append('logo')
        elif area < 60000:
            labels.append('thumbnail')
        elif abs(width - height) <= 200 or (aspect >= 0.6 and aspect <= 1.4):
            labels.append('product')
        else:
            labels.append('photo')

    # Deduplicate while preserving order
    seen = set()
    unique = []
    for label in labels:
        if label not in seen:
            seen.add(label)
            unique.append(label)

    return {
        'labels': unique,
        'primary_label': unique[0] if unique else 'photo'
    }


def safe_filename(url, idx, ext=None):
    parsed = urlsplit(url)
    base = os.path.basename(parsed.path) or f"image_{idx}"
    name, _ = os.path.splitext(base)
    name = re.sub(r'[^A-Za-z0-9._-]', '_', name)[:120]
    if ext:
        actual_ext = '.' + ext.lstrip('.')
    else:
        actual_ext = os.path.splitext(base)[1]
        if not actual_ext:
            actual_ext = '.jpg'
    if not name:
        name = f"image_{idx}"
    return f"{name}{actual_ext}"


def download_image(dir_path, url, idx, content, ext=None):
    os.makedirs(dir_path, exist_ok=True)
    fname = safe_filename(url, idx, ext)
    target = os.path.join(dir_path, fname)
    if os.path.exists(target):
        stem, suf = os.path.splitext(fname)
        target = os.path.join(dir_path, f"{stem}_{idx}{suf}")
        fname = os.path.basename(target)
    with open(target, 'wb') as f:
        f.write(content)
    return os.path.abspath(target), os.path.getsize(target)


def load_lines_or_json(path):
    try:
        with open(path, 'r', encoding='utf-8') as f:
            content = f.read().strip().lstrip('\ufeff')
    except Exception as e:
        logger.error(f"Failed to read file: {e}")
        sys.exit(1)
    if content.startswith('[') or content.startswith('{'):
        try:
            data = json.loads(content)
            if isinstance(data, list):
                return [str(item) for item in data if item]
            if isinstance(data, dict):
                return [str(item) for item in data.values() if item]
        except json.JSONDecodeError:
            pass
    return [line.strip() for line in content.splitlines() if line.strip() and not line.startswith('#')]


def parse_urls_json(value):
    text = value.strip().lstrip('\ufeff') if value else ''
    if not text:
        return []
    if text.startswith('[') or text.startswith('{'):
        try:
            data = json.loads(text)
        except json.JSONDecodeError as e:
            logger.error(f"Invalid JSON in --urls_json: {e}")
            sys.exit(1)
        if isinstance(data, list):
            return [str(item) for item in data if item]
        if isinstance(data, dict):
            return [str(item) for item in data.values() if item]
        logger.error("--urls_json must contain a JSON array or object of URLs")
        sys.exit(1)
    try:
        with open(text, 'r', encoding='utf-8') as f:
            content = f.read().strip()
    except Exception as e:
        logger.error(f"--urls_json file not found or unreadable: {e}")
        sys.exit(1)
    if not (content.startswith('[') or content.startswith('{')):
        logger.error(f"--urls_json file does not contain JSON: {text}")
        sys.exit(1)
    try:
        data = json.loads(content)
    except json.JSONDecodeError as e:
        logger.error(f"Invalid JSON in --urls_json file {text}: {e}")
        sys.exit(1)
    if isinstance(data, list):
        return [str(item) for item in data if item]
    if isinstance(data, dict):
        return [str(item) for item in data.values() if item]
    logger.error("--urls_json file must contain a JSON array or object of URLs")
    sys.exit(1)


class DownloadIndex:
    def __init__(self, download_dir):
        self.download_dir = download_dir
        os.makedirs(download_dir, exist_ok=True)
        self.index_path = os.path.join(download_dir, '.download_index.json')
        self._lock = threading.Lock()
        self._index = self._load()

    def _load(self):
        if os.path.exists(self.index_path):
            try:
                with open(self.index_path, 'r', encoding='utf-8') as f:
                    return json.load(f)
            except Exception:
                return {}
        return {}

    def _save(self):
        try:
            with open(self.index_path, 'w', encoding='utf-8') as f:
                json.dump(self._index, f, indent=2)
        except Exception as e:
            logger.debug(f"Failed to save download index: {e}")

    def get(self, sha1):
        with self._lock:
            path = self._index.get(sha1)
            if path and os.path.exists(path):
                return path
            if path:
                self._index.pop(sha1, None)
                self._save()
            return None

    def put(self, sha1, path):
        with self._lock:
            self._index[sha1] = path
            self._save()


def fetch_image(job):
    session = job['session']
    cache = job['cache']
    img_url = job['url']
    min_width = job['min_width']
    min_height = job['min_height']
    min_area = job['min_area']
    max_bytes = job['max_bytes']
    aspect_target = job['aspect_target']
    aspect_tol = job['aspect_tol']
    extract_exif_flag = job['extract_exif']
    phash_flag = job['phash']
    download_dir = job['download']
    image_idx = job['idx']
    retries = job.get('retries', 3)
    resize_spec = job.get('resize')
    resize_mode = job.get('resize_mode', 'contain')
    resize_crop = job.get('resize_crop', 'center')
    convert_webp = job.get('convert_webp', False)
    webp_quality = job.get('webp_quality', 85)
    skip_existing_sha1 = job.get('skip_existing_sha1', False)
    download_index = job.get('download_index')
    classify_flag = job.get('classify', False)
    source_label = job.get('label', '')

    result = {'src': img_url, 'width': None, 'height': None, 'bytes': None,
              'format': None, 'sha1': None, 'phash': None, 'exif': None,
              'average_color': None, 'dominant_colors': None,
              'labels': None, 'primary_label': None, 'downloaded_path': None,
              'skipped': False}

    content = None
    content_type = ''

    try:
        for attempt in range(retries):
            try:
                if cache is not None:
                    content, content_type = cache.cached_get(img_url, session)
                else:
                    r = session.get(img_url, timeout=15, stream=True)
                    r.raise_for_status()
                    content_length = r.headers.get('content-length')
                    if content_length and int(content_length) < 1000:
                        result['reason'] = 'Image too small (<1000 bytes) based on content-length'
                        return result
                    if content_length and int(content_length) > max_bytes:
                        result['reason'] = f'Image too large (>{max_bytes} bytes) based on content-length'
                        return result
                    content_type = r.headers.get('Content-Type', '').lower()
                    content = bytearray()
                    for chunk in r.iter_content(chunk_size=8192):
                        if chunk:
                            content.extend(chunk)
                        if len(content) > max_bytes:
                            result['reason'] = f'Image too large (>{max_bytes} bytes) while downloading'
                            return result
                    content = bytes(content)
                break
            except requests.exceptions.RequestException as e:
                if attempt < retries - 1:
                    logger.debug(f"Retry {attempt + 1}/{retries} for {img_url}: {e}")
                    time.sleep(0.5 * (attempt + 1))
                    continue
                raise

        if not content:
            result['reason'] = 'Empty content'
            return result

        if len(content) < 1000:
            result['reason'] = 'Image too small (<1000 bytes)'
            return result
        if len(content) > max_bytes:
            result['reason'] = f'Image too large (>{max_bytes} bytes)'
            return result

        if not content_type:
            content_type = ''
        if content_type and not content_type.lower().startswith('image/'):
            result['reason'] = f'Skipping non-image content-type: {content_type}'
            return result

        result['bytes'] = len(content)
        result['format'] = format_from_url(img_url)

        with Image.open(io.BytesIO(content)) as img:
            width, height = img.size
            result['width'] = width
            result['height'] = height

            if width < min_width:
                result['reason'] = f'Width ({width}) < min_width ({min_width})'
                return result
            if min_height and height < min_height:
                result['reason'] = f'Height ({height}) < min_height ({min_height})'
                return result
            if min_area and (width * height) < min_area:
                result['reason'] = f'Area ({width * height}) < min_area ({min_area})'
                return result
            if aspect_target and not aspect_matches(width, height, aspect_target, aspect_tol):
                actual = width / height if height else 0
                target = aspect_target[0] / aspect_target[1]
                result['reason'] = f'Aspect ratio {actual:.3f} not matching {target:.3f} +/- {aspect_tol}'
                return result

            if phash_flag:
                try:
                    result['phash'] = compute_phash(img.copy())
                except Exception as e:
                    result['phash'] = None
                    logger.debug(f"pHash failed for {img_url}: {e}")

            if extract_exif_flag:
                try:
                    result['exif'] = extract_exif(img)
                    result['average_color'] = average_color(img)
                    result['dominant_colors'] = dominant_color(img)
                except Exception as e:
                    logger.debug(f"EXIF/metadata failed for {img_url}: {e}")

            if classify_flag:
                try:
                    classification = classify_image(img, width, height, img_url, source_label)
                    result['labels'] = classification['labels']
                    result['primary_label'] = classification['primary_label']
                except Exception as e:
                    logger.debug(f"Classification failed for {img_url}: {e}")

            if resize_spec or convert_webp:
                try:
                    processed_content, ext, processed_img = process_image(img, convert_webp, webp_quality, resize_spec, resize_mode, resize_crop)
                    content = processed_content
                    result['bytes'] = len(content)
                    result['width'], result['height'] = processed_img.size
                    result['format'] = 'webp' if convert_webp else ext
                except Exception as e:
                    result['reason'] = f'Image processing failed: {e}'
                    return result

        result['sha1'] = hashlib.sha1(content).hexdigest()

        if download_dir:
            try:
                if skip_existing_sha1 and download_index:
                    existing = download_index.get(result['sha1'])
                    if existing:
                        result['downloaded_path'] = existing
                        result['skipped'] = True
                        return result

                ext = None
                if result['format']:
                    ext = result['format']
                path, size = download_image(download_dir, img_url, image_idx, content, ext)
                result['downloaded_path'] = path
                if skip_existing_sha1 and download_index:
                    download_index.put(result['sha1'], path)
            except Exception as e:
                result['reason'] = f'Download failed: {e}'
                return result

        return result
    except requests.exceptions.RequestException as e:
        result['reason'] = f'Request failed after {retries} attempts: {e}'
        return result
    except IOError as e:
        result['reason'] = f'Failed to process image (invalid format?): {e}'
        return result
    except Exception as e:
        result['reason'] = f'Unexpected error: {e}'
        return result


def extract_images_from_html(html, base_url, flags, url_filter_re, formats_whitelist):
    soup = BeautifulSoup(html, 'lxml')
    image_sources = {}

    def add_image(src, label):
        normalized = normalize_url(src, base_url)
        if not normalized:
            return
        if not is_valid_image_url(normalized, formats_whitelist):
            return
        if url_filter_re and not url_filter_re.search(normalized):
            return
        if normalized not in image_sources:
            image_sources[normalized] = label

    if flags.get('type_img'):
        lazy_attrs = ['data-src', 'data-original', 'data-lazy', 'data-lazy-src',
                      'data-asrc', 'data-img', 'data-url', 'data-image',
                      'data-large_image', 'data-large', 'data-hi-res',
                      'data-zoom-image', 'data-full', 'src']
        for img in soup.find_all('img'):
            for attr in lazy_attrs:
                src = img.get(attr)
                if src:
                    add_image(src, f'img:{attr}')
            srcset = img.get('srcset') or img.get('data-srcset')
            if srcset:
                for part in srcset.split(','):
                    part = part.strip()
                    if part:
                        add_image(part.split(' ')[0], 'img:srcset')

        for source in soup.find_all('source'):
            srcset = source.get('srcset') or source.get('data-srcset')
            if srcset:
                for part in srcset.split(','):
                    part = part.strip()
                    if part:
                        add_image(part.split(' ')[0], 'source:srcset')

    if flags.get('a_href'):
        for a in soup.find_all('a', href=True):
            add_image(a['href'], 'a_href')

    if flags.get('a_data_fancybox'):
        for a in soup.find_all('a', attrs={'data-fancybox': True}):
            href = a.get('href')
            if href and not href.startswith('javascript'):
                add_image(href, 'a_data_fancybox')

    if flags.get('a_data_image'):
        for a in soup.find_all('a', attrs={'data-image': True}):
            data_image = a.get('data-image')
            if data_image:
                add_image(data_image, 'a_data_image')

    if flags.get('background_url'):
        for elem in soup.find_all(attrs={'style': True}):
            style = elem.get('style', '')
            matches = re.findall(r'background(?:-image)?\s*:\s*.*?url\([\'"]?(.*?)[\'"]?\)', style)
            for match in matches:
                add_image(match, 'background')

    if flags.get('og_meta'):
        for meta in soup.find_all('meta'):
            prop = meta.get('property') or meta.get('name')
            if prop in ('og:image', 'og:image:url', 'og:image:secure_url', 'twitter:image'):
                content = meta.get('content')
                if content:
                    add_image(content, f'meta:{prop}')

    if flags.get('video_poster'):
        for vid in soup.find_all('video', poster=True):
            add_image(vid['poster'], 'video:poster')

    return image_sources


def filter_and_sort_images(images, args):
    include_types = None
    if args.source_types:
        include_types = [t.strip() for t in args.source_types.split(',') if t.strip()]
    exclude_types = None
    if args.exclude_source_types:
        exclude_types = [t.strip() for t in args.exclude_source_types.split(',') if t.strip()]

    filtered = []
    for img in images:
        st = img.get('source_type', '')
        if include_types:
            if not any(t in st for t in include_types):
                continue
        if exclude_types:
            if any(t in st for t in exclude_types):
                continue
        filtered.append(img)

    if not args.sort_by:
        return filtered

    sort_key = args.sort_by
    def key_fn(img):
        if sort_key == 'width':
            return img.get('width', 0) or 0
        if sort_key == 'height':
            return img.get('height', 0) or 0
        if sort_key == 'area':
            return (img.get('width', 0) or 0) * (img.get('height', 0) or 0)
        if sort_key == 'bytes':
            return img.get('bytes', 0) or 0
        if sort_key == 'format':
            return img.get('format', '') or ''
        return 0

    filtered.sort(key=key_fn, reverse=(args.sort_order == 'desc'))
    return filtered


def scan_url(url, args, session, cache, download_index=None):
    flags = {
        'type_img': args.type_img,
        'a_href': args.a_href,
        'a_data_fancybox': args.a_data_fancybox,
        'a_data_image': args.a_data_image,
        'background_url': args.background_url,
        'og_meta': args.og_meta,
        'video_poster': args.video_poster,
    }

    if args.browser:
        try:
            from playwright.sync_api import sync_playwright
        except ImportError:
            logger.error("Playwright is not installed. Run: pip install playwright && playwright install")
            sys.exit(1)
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            page = browser.new_page(user_agent='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36')
            try:
                page.goto(url, timeout=30000, wait_until="networkidle")
            except Exception as e:
                logger.warning(f"Page load might be incomplete: {e}")
            page.evaluate(f"""
                async () => {{
                    await new Promise((resolve) => {{
                        let totalHeight = 0; let distance = {args.scroll_step};
                        let maxScrolls = {args.scroll_max}; let scrolls = 0;
                        let timer = setInterval(() => {{
                            window.scrollBy(0, distance);
                            totalHeight += distance; scrolls++;
                            if(totalHeight >= document.body.scrollHeight || scrolls >= maxScrolls){{
                                clearInterval(timer); resolve();
                            }}
                        }}, {args.scroll_delay});
                    }});
                }}
            """)
            html_content = page.content()
            browser.close()
    else:
        if cache is not None:
            content, _ = cache.cached_get(url, session)
            html_content = content.decode('utf-8', errors='replace') if content else ''
        else:
            r = session.get(url, timeout=15)
            r.raise_for_status()
            html_content = r.text

    url_filter_re = re.compile(args.url_filter) if args.url_filter else None
    formats_whitelist = None
    if args.formats:
        formats_whitelist = set(f.strip().lower().lstrip('.') for f in args.formats.split(','))

    image_sources = extract_images_from_html(
        html_content, url, flags, url_filter_re, formats_whitelist
    )

    if not args.include_duplicates:
        pass

    aspect_target = parse_aspect_ratio(args.aspect_ratio) if args.aspect_ratio else None
    jobs = []
    idx = 0
    for img_url, label in image_sources.items():
        jobs.append({
            'session': session,
            'cache': cache,
            'url': img_url,
            'min_width': args.min_width,
            'min_height': args.min_height,
            'min_area': args.min_area,
            'max_bytes': args.max_bytes,
            'aspect_target': aspect_target,
            'aspect_tol': args.aspect_tolerance,
            'extract_exif': args.extract_exif,
            'phash': args.phash,
            'download': args.download,
            'idx': idx,
            'label': label,
            'retries': args.retries,
            'resize': args.resize,
            'resize_mode': args.resize_mode,
            'resize_crop': args.resize_crop,
            'convert_webp': args.convert_webp,
            'webp_quality': args.webp_quality,
            'skip_existing_sha1': args.skip_existing_sha1,
            'download_index': download_index,
            'classify': args.classify,
        })
        idx += 1

    valid_images = []
    failed_images = []
    total_jobs = len(jobs)
    processed = 0

    if total_jobs > 0:
        stream_event('scan_start', url=url, total_images=total_jobs)

    with concurrent.futures.ThreadPoolExecutor(max_workers=10) as executor:
        futures = {executor.submit(fetch_image, job): job for job in jobs}
        for future in concurrent.futures.as_completed(futures, timeout=60):
            job = futures[future]
            processed += 1
            stream_event('image_progress', current=processed, total=total_jobs, url=job['url'])
            try:
                res = future.result()
            except concurrent.futures.TimeoutError:
                failed = {'src': job['url'], 'source_type': job['label'], 'reason': 'Timeout while processing request'}
                failed_images.append(failed)
                stream_event('image_failed', data=failed)
                continue
            except Exception as e:
                failed = {'src': job['url'], 'source_type': job['label'], 'reason': str(e)}
                failed_images.append(failed)
                stream_event('image_failed', data=failed)
                continue
            if not res:
                continue
            res['source_type'] = job['label']
            if 'reason' in res:
                failed = {'src': res['src'], 'width': res.get('width'),
                          'height': res.get('height'), 'source_type': job['label'],
                          'reason': res.pop('reason')}
                failed_images.append(failed)
                stream_event('image_failed', data=failed)
            else:
                valid_images.append(res)
                stream_event('image_result', data=res)

    if args.phash and not args.include_duplicates:
        seen_phashes = {}
        unique = []
        for img in valid_images:
            h = img.get('phash')
            if h is None:
                unique.append(img)
                continue
            matched = None
            for seen_url, seen_h in seen_phashes.items():
                dist = phash_distance(h, seen_h)
                if dist is not None and dist <= args.phash_threshold:
                    matched = seen_url
                    break
            if matched:
                img['duplicate_of'] = matched
                failed = {'src': img['src'], 'source_type': img.get('source_type'),
                          'reason': f'Duplicate of {matched} (pHash distance <= {args.phash_threshold})'}
                failed_images.append(failed)
                stream_event('image_failed', data=failed)
            else:
                seen_phashes[img['src']] = h
                unique.append(img)
        valid_images = unique

    valid_images = filter_and_sort_images(valid_images, args)
    stream_event('scan_complete', url=url, total_images=total_jobs,
                   success_count=len(valid_images), failed_count=len(failed_images))

    return valid_images, failed_images


def download_from_list(urls, target_dir, args, session, cache, download_index=None):
    url_filter_re = re.compile(args.url_filter) if args.url_filter else None
    formats_whitelist = None
    if args.formats:
        formats_whitelist = set(f.strip().lower().lstrip('.') for f in args.formats.split(','))

    valid_images = []
    failed_images = []
    idx = 0
    jobs = []
    for img_url in urls:
        normalized = normalize_url(img_url, img_url)
        if not normalized or not is_valid_image_url(normalized, formats_whitelist):
            failed = {'src': img_url, 'source_type': 'list', 'reason': 'Invalid URL or format'}
            failed_images.append(failed)
            stream_event('image_failed', data=failed)
            continue
        if url_filter_re and not url_filter_re.search(normalized):
            failed = {'src': img_url, 'source_type': 'list', 'reason': 'URL did not match --url_filter'}
            failed_images.append(failed)
            stream_event('image_failed', data=failed)
            continue
        jobs.append({
            'session': session,
            'cache': cache,
            'url': normalized,
            'min_width': args.min_width,
            'min_height': args.min_height,
            'min_area': args.min_area,
            'max_bytes': args.max_bytes,
            'aspect_target': parse_aspect_ratio(args.aspect_ratio) if args.aspect_ratio else None,
            'aspect_tol': args.aspect_tolerance,
            'extract_exif': args.extract_exif,
            'phash': args.phash,
            'download': target_dir,
            'idx': idx,
            'label': 'list',
            'retries': args.retries,
            'resize': args.resize,
            'resize_mode': args.resize_mode,
            'resize_crop': args.resize_crop,
            'convert_webp': args.convert_webp,
            'webp_quality': args.webp_quality,
            'skip_existing_sha1': args.skip_existing_sha1,
            'download_index': download_index,
            'classify': args.classify,
        })
        idx += 1

    total_jobs = len(jobs)
    processed = 0
    if total_jobs > 0:
        stream_event('scan_start', source='download_list', total_images=total_jobs)

    with concurrent.futures.ThreadPoolExecutor(max_workers=10) as executor:
        futures = {executor.submit(fetch_image, job): job for job in jobs}
        for future in concurrent.futures.as_completed(futures, timeout=60):
            job = futures[future]
            processed += 1
            stream_event('image_progress', current=processed, total=total_jobs, url=job['url'])
            try:
                res = future.result()
            except Exception as e:
                failed = {'src': job['url'], 'source_type': 'list', 'reason': str(e)}
                failed_images.append(failed)
                stream_event('image_failed', data=failed)
                continue
            if not res:
                continue
            res['source_type'] = 'list'
            if 'reason' in res:
                failed = {'src': res['src'], 'source_type': 'list', 'reason': res.pop('reason')}
                failed_images.append(failed)
                stream_event('image_failed', data=failed)
            else:
                valid_images.append(res)
                stream_event('image_result', data=res)

    valid_images = filter_and_sort_images(valid_images, args)
    stream_event('scan_complete', source='download_list', total_images=total_jobs,
                   success_count=len(valid_images), failed_count=len(failed_images))
    return valid_images, failed_images


def main():
    args = parse_args()
    set_stream_enabled(args.stream)

    if not args.url and not args.urls_file and not args.urls_json and not args.download_list:
        logger.error("You must provide a URL, --urls_file, --urls_json, or --download_list.")
        sys.exit(1)

    session = create_session()
    cache = HttpCache(args.cache_dir) if args.cache_dir else None

    download_index = None
    if args.download and args.skip_existing_sha1:
        download_index = DownloadIndex(args.download)

    all_valid = []
    all_failed = []

    try:
        if args.download_list:
            if not args.download:
                logger.error("--download_list requires --download <directory>.")
                sys.exit(1)
            if os.path.exists(args.download_list):
                urls = load_lines_or_json(args.download_list)
            else:
                urls = [line.strip() for line in args.download_list.splitlines() if line.strip()]
            v, f = download_from_list(urls, args.download, args, session, cache, download_index)
            all_valid.extend(v)
            all_failed.extend(f)
        else:
            urls = []
            if args.urls_json:
                urls = parse_urls_json(args.urls_json)
            elif args.urls_file:
                if not os.path.exists(args.urls_file):
                    logger.error(f"File not found: {args.urls_file}")
                    sys.exit(1)
                urls = load_lines_or_json(args.urls_file)
            elif args.url:
                urls = [args.url]

            for u in urls:
                logger.info(f"Scanning: {u}")
                v, f = scan_url(u, args, session, cache, download_index)
                all_valid.extend(v)
                all_failed.extend(f)

        all_valid = filter_and_sort_images(all_valid, args)
        output = {'success': all_valid, 'failed': all_failed}
        if STREAM_ENABLED:
            stream_event('complete', success=all_valid, failed=all_failed)
        else:
            print(json.dumps(output, indent=2, ensure_ascii=False))

    except Exception as e:
        logger.error(f"Error: {e}")
        sys.exit(1)


if __name__ == "__main__":
    main()
