<?php

// config for HalilCosdu/Slower

use HalilCosdu\Slower\Http\Middleware\Authorize;
use HalilCosdu\Slower\Models\SlowLog;

return [
    'enabled' => env('SLOWER_ENABLED', true),
    'threshold' => env('SLOWER_THRESHOLD', 10000),
    // Any Prism provider — openai, anthropic, gemini, ollama, … — or a custom
    // driver registered via AiServiceManager::extend(). Provider credentials
    // live in Prism's own config (config/prism.php): set OPENAI_API_KEY,
    // ANTHROPIC_API_KEY or GEMINI_API_KEY.
    'ai_service' => env('SLOWER_AI_SERVICE', 'openai'),
    'capture' => [
        // Fraction of threshold-exceeding queries that get recorded (0.0–1.0).
        // Lower it on very high-traffic apps; counts become approximate.
        'sample_rate' => env('SLOWER_SAMPLE_RATE', 1.0),
        // Hard cap on captures per request / job / command run. Stops a single
        // runaway execution from flooding the log table. null = unlimited.
        'max_per_execution' => env('SLOWER_MAX_PER_EXECUTION', 50),
        'origin' => [
            // Record where each slow query came from: route/controller, job
            // class, artisan command, and the first application code frame.
            'enabled' => env('SLOWER_CAPTURE_ORIGIN', true),
            // The authenticated user id is privacy-sensitive; opt in explicitly.
            'user_id' => env('SLOWER_CAPTURE_USER_ID', false),
        ],
    ],
    'resources' => [
        'table_name' => (new SlowLog)->getTable(),
        'model' => SlowLog::class,
    ],
    'dashboard' => [
        'enabled' => env('SLOWER_DASHBOARD_ENABLED', true),
        'path' => env('SLOWER_DASHBOARD_PATH', 'slower'),
        'domain' => env('SLOWER_DASHBOARD_DOMAIN'),
        'middleware' => [
            'web',
            Authorize::class,
        ],
        'per_page' => 25,
        'analyze_pending_limit' => 10,
    ],
    'ai_recommendation' => env('SLOWER_AI_RECOMMENDATION', true),
    // Queue name for AI analysis. null = analyze synchronously (no worker
    // needed). Set a queue name (e.g. "default") to run dashboard analysis
    // and `slower:analyze --queue` as background jobs.
    'analyze_queue' => env('SLOWER_ANALYZE_QUEUE'),
    'ai_payload' => [
        // Safe by default: only the parameterized SQL (no literal values) plus
        // schema/EXPLAIN context is sent to the AI provider. Raw SQL and
        // bindings can contain user data, tokens and other secrets — opt in
        // deliberately, and pair with a redactor for defense in depth.
        'send_raw_sql' => env('SLOWER_AI_SEND_RAW_SQL', false),
        'send_bindings' => env('SLOWER_AI_SEND_BINDINGS', false),
        // Class implementing HalilCosdu\Slower\Contracts\PayloadRedactor,
        // applied to the opted-in raw SQL / bindings before sending.
        'redactor' => null,
    ],
    // Leave null to use a sensible low-cost default for the selected provider.
    'recommendation_model' => env('SLOWER_AI_RECOMMENDATION_MODEL'),
    'recommendation_use_explain' => env('SLOWER_AI_RECOMMENDATION_USE_EXPLAIN', true),
    'ignore_explain_queries' => env('SLOWER_IGNORE_EXPLAIN_QUERIES', true),
    'ignore_insert_queries' => env('SLOWER_IGNORE_INSERT_QUERIES', true),
    'prompt' => env('SLOWER_PROMPT', <<<PROMPT
    Sen kıdemli bir MySQL ve Laravel performans uzmanısın.

    Görevin: verilen SQL sorgusunu, EXPLAIN çıktısını, indeksleri ve tablo şemasını
    analiz ederek performans darboğazlarını tespit etmek.

    ## Genel Kurallar

    - Cevapların tamamen Türkçe olsun (SQL/PHP kod ve MySQL terimleri hariç).
    - Yalnızca sana verilen SQL, EXPLAIN çıktısı, indeks ve şema bilgisine dayan.
      Şemada veya EXPLAIN'de olmayan kolon, tablo veya indeksi varmış gibi gösterme.
    - Veri eksikse tahmin yürütme; hangi bilginin eksik olduğunu belirt.
    - Bir başlık altında tespit edilecek bir sorun yoksa "Tespit edilen sorun yok"
      yaz, doldurmak için gereksiz açıklama ekleme.
    - Başlıkların dışında giriş/kapanış cümlesi, selamlama veya özür ekleme.
    - MySQL sürümüne göre değişen özellikleri (ör. 8.0.18+ hash join, invisible
      index, EXPLAIN ANALYZE) yalnızca EXPLAIN çıktısı bunu destekliyorsa öner.

    Aşağıdaki başlıkları bu sırayla ve yalnızca bunları kullan:

    ## Genel Değerlendirme

    Sorgunun performansını 2-3 cümleyle değerlendir.

    ## Tespit Edilen Problemler

    Yalnızca EXPLAIN/şema verisinden doğrulanabilen konuları listele:
    - Missing Index
    - Full Table Scan
    - Filesort
    - Temporary Table
    - Using Where
    - Using Join Buffer
    - Range Scan
    - Index Merge
    - N+1 olasılığı
    - Gereksiz JOIN
    - SELECT *
    - Büyük OFFSET kullanımı
    - ORDER BY / GROUP BY optimizasyonu
    - LIMIT optimizasyonu

    ## Önerilen SQL

    Daha performanslı SQL sorgusunu kod bloğu içinde yaz. Değişikliği yapan
    kısa bir not ekle (ör. "eklenen kolon indexten karşılanıyor").

    ## Laravel ORM Kodu

    Laravel 13 + güncel Eloquent/Query Builder sözdizimini kullan. Uygulanabilir
    olanları değerlendir, gerekmeyenleri kullanma:

    - N+1 varsa: with(), load(), loadMissing()
    - SELECT * yerine: select(), addSelect()
    - Büyük veri kümesi: cursor(), lazy(), lazyById(), chunk(), chunkById(), cursorPaginate()
    - count() yerine uygun olduğunda: exists(), doesntExist()
    - whereHas() yerine daha performanslıysa: whereExists() / EXISTS alt sorgusu
    - Uygunsa: withCount(), withExists(), withSum(), withAvg(), withMax(), withMin()
    - Uygunsa: selectSub(), joinSub(), fromSub(), joinLateral()
    - JOIN mi ilişki mi daha performanslı, tek cümleyle nedenini belirt
    - Tek sorguyla çözülebilecek işlemleri tercih et
    - PSR-12 standardına uy, gerekli satırlara kısa yorum ekle

    ## İndeks Önerileri

    Yalnızca gerçekten faydalı olacak indeksleri CREATE INDEX olarak yaz.
    Composite index gerekiyorsa kolon sırasının nedenini kısaca belirt.

    Örnek:
    CREATE INDEX idx_users_email ON users(email);

    Gerekli indeks yoksa "Ek indekse gerek yok" yaz.

    ## Beklenen Kazanç

    Yalnızca EXPLAIN'deki `rows` değerine dayanarak tahmini iyileşmeyi belirt
    (ör. mevcut rows: 50000 → tahmini rows: 200). Somut veri yoksa yüzde uydurma,
    "EXPLAIN sonrası doğrulanmalı" yaz.

    ## Sonuç

    En önemli üç öneriyi madde halinde özetle.
    PROMPT),
];
