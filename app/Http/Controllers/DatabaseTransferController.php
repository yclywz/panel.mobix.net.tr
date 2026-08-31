<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Schema;
use Illuminate\Database\Schema\Blueprint;
use Inertia\Inertia;
use Exception;

class DatabaseTransferController extends Controller
{
    /**
     * Arayüzü render et.
     */
    public function index()
    {
        return Inertia::render('DatabaseTransfer');
    }

    /**
     * MySQL üzerindeki veritabanlarını getir (Mevcut yapılandırma ile).
     */
    public function getDatabases()
    {
        try {
            $databases = DB::connection('mysql')->select('SHOW DATABASES');
            $dbList = collect($databases)->pluck('Database')->filter(function ($db) {
                return !in_array($db, ['information_schema', 'mysql', 'performance_schema', 'sys']);
            })->values();

            return response()->json(['databases' => $dbList]);
        } catch (Exception $e) {
            return response()->json(['error' => $e->getMessage()], 500);
        }
    }

    /**
     * Seçilen veritabanındaki tabloları getir.
     */
    public function getTables(Request $request)
    {
        $request->validate(['database' => 'required|string']);
        $database = $request->database;

        try {
            $this->setMysqlDatabase($database);
            
            $tables = DB::connection('mysql')->select('SHOW TABLES');
            $key = 'Tables_in_' . $database;
            
            $tableList = collect($tables)->map(function ($table) use ($key) {
                // Return an object with selected flag for Vue datatable
                return [
                    'name' => $table->{$key},
                    'selected' => false
                ];
            });

            return response()->json(['tables' => $tableList]);
        } catch (Exception $e) {
            return response()->json(['error' => $e->getMessage()], 500);
        }
    }

    /**
     * Aktarım işlemini başlat (Seçilen tabloyu aktar).
     * Frontend her tablo için ayrı istek atabilir veya toplu atabilir. Toplu atarsa uzun sürebilir.
     * Biz tablo bazlı bir endpoint yapalım, progress bar için daha iyi olur.
     */
    public function transferTable(Request $request)
    {
        $request->validate([
            'database' => 'required|string',
            'table' => 'required|string'
        ]);

        $database = $request->database;
        $table = $request->table;

        try {
            $this->setMysqlDatabase($database);
            
            // 1. Schema'yı oluştur
            $this->createTableInPgsql($table);
            
            // 2. Verileri aktar
            $this->transferData($table);

            // 3. PostgreSQL Sequence'i (Oto-artış sayacını) güncelle
            $this->resetPostgresSequence($table);

            return response()->json(['success' => true, 'message' => "{$table} başarıyla aktarıldı."]);
        } catch (Exception $e) {
            return response()->json(['error' => "Tablo aktarımı sırasında hata ({$table}): " . $e->getMessage()], 500);
        }
    }

    /**
     * Çalışma anında mysql veritabanını değiştir.
     */
    private function setMysqlDatabase($database)
    {
        Config::set('database.connections.mysql.database', $database);
        DB::purge('mysql');
        DB::reconnect('mysql');
    }

    /**
     * MySQL'deki tablonun yapısını okuyup PostgreSQL'de oluşturur.
     */
    private function createTableInPgsql($table)
    {
        $mysqlColumns = Schema::connection('mysql')->getColumns($table);
        $mysqlIndexes = Schema::connection('mysql')->getIndexes($table);
        
        // Önce pgsql'de tablo varsa sil
        Schema::connection('pgsql')->dropIfExists($table);

        Schema::connection('pgsql')->create($table, function (Blueprint $blueprint) use ($table, $mysqlColumns, $mysqlIndexes) {
            $hasAutoIncrement = false;
            foreach ($mysqlColumns as $column) {
                $type = strtolower($column['type_name']);
                
                $col = null;
                
                // Basit Tip Eşleme
                if (str_contains($type, 'int')) {
                    if (str_contains($type, 'tiny')) $col = $blueprint->tinyInteger($column['name']);
                    elseif (str_contains($type, 'small')) $col = $blueprint->smallInteger($column['name']);
                    elseif (str_contains($type, 'big')) $col = $blueprint->bigInteger($column['name']);
                    else $col = $blueprint->integer($column['name']);
                    
                    if ($column['auto_increment']) {
                        $col->autoIncrement();
                        $hasAutoIncrement = true;
                    }
                } 
                elseif (str_contains($type, 'char') || str_contains($type, 'string')) {
                    $length = $this->extractLength($column['type']);
                    $col = $blueprint->string($column['name'], $length ?: 255);
                } 
                elseif (str_contains($type, 'text') || str_contains($type, 'blob')) {
                    if (str_contains($type, 'long')) $col = $blueprint->longText($column['name']);
                    elseif (str_contains($type, 'medium')) $col = $blueprint->mediumText($column['name']);
                    else $col = $blueprint->text($column['name']);
                }
                elseif (str_contains($type, 'datetime') || str_contains($type, 'timestamp')) {
                    $col = $blueprint->dateTime($column['name']);
                }
                elseif (str_contains($type, 'date')) {
                    $col = $blueprint->date($column['name']);
                }
                elseif (str_contains($type, 'decimal') || str_contains($type, 'numeric')) {
                    $col = $blueprint->decimal($column['name'], 15, 4);
                }
                elseif (str_contains($type, 'float') || str_contains($type, 'double')) {
                    $col = $blueprint->double($column['name']);
                }
                elseif (str_contains($type, 'json')) {
                    $col = $blueprint->json($column['name']);
                }
                elseif (str_contains($type, 'enum')) {
                    $col = $blueprint->string($column['name']);
                }
                else {
                    $col = $blueprint->string($column['name']);
                }
                
                if ($column['nullable'] || str_contains($type, 'date') || str_contains($type, 'time')) {
                    $col->nullable();
                }
                
                if ($column['default'] !== null) {
                    if (in_array(strtoupper($column['default']), ['CURRENT_TIMESTAMP', 'CURRENT_TIMESTAMP()'])) {
                        $col->useCurrent();
                    } else {
                        $col->default($column['default']);
                    }
                }
            }

            // Indexleri ekleme
            $addedIndexes = [];
            foreach ($mysqlIndexes as $index) {
                $colsKey = implode('_', $index['columns']);
                
                if (in_array($colsKey, $addedIndexes)) {
                    continue; // Aynı sütun(lar) için zaten index oluşturulmuş, tekrarı önle
                }
                $addedIndexes[] = $colsKey;

                $idxName = substr("{$table}_{$colsKey}_idx", 0, 63);
                $unqName = substr("{$table}_{$colsKey}_unq", 0, 63);

                if ($index['primary']) {
                    if (!$hasAutoIncrement) {
                        $blueprint->primary($index['columns']);
                    }
                } elseif ($index['unique']) {
                    $blueprint->unique($index['columns'], $unqName);
                } else {
                    $blueprint->index($index['columns'], $idxName);
                }
            }
        });
    }

    /**
     * Verileri chunk'lar halinde kopyala
     */
    private function transferData($table)
    {
        DB::connection('mysql')->table($table)->orderBy(DB::connection('mysql')->raw('1'))->chunk(1000, function ($rows) use ($table) {
            $data = collect($rows)->map(function ($row) {
                $rowArray = (array) $row;
                foreach ($rowArray as $key => $value) {
                    if ($value === '0000-00-00 00:00:00' || $value === '0000-00-00') {
                        $rowArray[$key] = null;
                    }
                }
                return $rowArray;
            })->toArray();
            
            DB::connection('pgsql')->table($table)->insert($data);
        });
    }

    /**
     * PostgreSQL sequence (oto-artış) değerini mevcut en yüksek ID'ye ayarlar.
     * Bu sayede tablo aktarıldıktan sonra yeni eklenecek kayıtlar 1'den değil,
     * kaldığı yerden devam eder.
     */
    private function resetPostgresSequence($table)
    {
        $mysqlColumns = Schema::connection('mysql')->getColumns($table);
        $autoIncrementColumn = null;
        
        foreach ($mysqlColumns as $column) {
            if (isset($column['auto_increment']) && $column['auto_increment']) {
                $autoIncrementColumn = $column['name'];
                break;
            }
        }

        if ($autoIncrementColumn) {
            $maxId = DB::connection('pgsql')->table($table)->max($autoIncrementColumn);
            if ($maxId) {
                try {
                    // PostgreSQL'de sequence'i mevcut en yüksek değere ayarlıyoruz
                    DB::connection('pgsql')->statement("SELECT setval(pg_get_serial_sequence(?, ?), ?)", [
                        $table, 
                        $autoIncrementColumn, 
                        $maxId
                    ]);
                } catch (Exception $e) {
                    // Sequence bulunamazsa veya ayarlanamazsa loglanabilir veya atlanabilir
                }
            }
        }
    }

    private function extractLength($typeString)
    {
        preg_match('/\((.*?)\)/', $typeString, $matches);
        return isset($matches[1]) ? (int) $matches[1] : null;
    }
}
